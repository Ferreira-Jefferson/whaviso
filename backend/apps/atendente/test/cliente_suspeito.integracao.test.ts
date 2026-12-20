// Cliente suspeito (marca da loja): o robô passa a conversa para uma pessoa na 1ª mensagem, com texto
// neutro, uma vez só. Depois do "devolver" do painel, o robô atende normal. Motor real, role whaviso_atendente.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, contexto, fecharPools, inserirEntrada, lerEnvios, limpar, MASTER_KEY, poolAtendente, poolSuper,
  semear, statusConversa, type Cenario,
} from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-teste', 'silent')
const registry = criarRegistry()
const pixDecifra = criarPixDecifra(MASTER_KEY)

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

const marcar = (c: Cenario, suspeito: boolean) =>
  poolSuper.query(`update public.clientes set suspeito = $2, suspeito_motivo = 'teste' where id = $1`, [c.clienteId, suspeito])

// Mesmo efeito do POST /v1/conversas/:id/devolver da api: status ia, sem dono, contexto intacto.
const devolver = (c: Cenario) =>
  poolSuper.query(`update public.conversas set status = 'ia', atendido_por_membro_id = null, humano_desde = null where id = $1`, [c.conversaId])

function montar(c: Cenario): DepsMotor {
  return { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas: null }
}

describe.skipIf(!online)('atendente: cliente suspeito', () => {
  it('suspeito passa para uma pessoa na 1ª mensagem, com texto neutro e aviso ao painel com o motivo', async () => {
    const c = await semear()
    cenarios.push(c.contaId)
    await marcar(c, true)
    const ouvinte = await poolSuper.connect()
    const avisos: string[] = []
    ouvinte.on('notification', (n) => n.payload && avisos.push(n.payload))
    await ouvinte.query('listen whaviso_eventos')
    try {
      await inserirEntrada(c, 'texto', 'oi')
      expect(await processarProximaMensagem(montar(c))).toBe('processada')
      expect(await statusConversa(c.conversaId)).toBe('humano')
      const envios = await lerEnvios(c.conversaId)
      expect(envios).toHaveLength(1)
      const texto = JSON.stringify(envios[0]?.payload)
      expect(texto).toContain('Vou te passar para uma pessoa da loja')
      expect(texto).not.toMatch(/suspeit|golpe|teste/i)
      await new Promise((r) => setTimeout(r, 200))
      expect(avisos.some((a) => a.includes('cliente_suspeito'))).toBe(true)
      expect(avisos.join()).not.toMatch(/teste|telefone/)
    } finally {
      ouvinte.release()
    }
  })

  it('depois de devolver no painel, o robô atende normal e não passa de novo', async () => {
    const c = await semear()
    cenarios.push(c.contaId)
    await marcar(c, true)
    await inserirEntrada(c, 'texto', 'oi')
    await processarProximaMensagem(montar(c))
    expect(await statusConversa(c.conversaId)).toBe('humano')
    expect((await contexto(c.conversaId))['suspeito_tratado']).toBe(true)

    await devolver(c)
    await inserirEntrada(c, 'texto', 'oi de novo')
    expect(await processarProximaMensagem(montar(c))).toBe('processada')
    expect(await statusConversa(c.conversaId)).toBe('ia')
    const envios = await lerEnvios(c.conversaId)
    expect(envios.length).toBeGreaterThan(1)
    expect(JSON.stringify(envios.at(-1)?.payload)).not.toContain('Vou te passar para uma pessoa')
  })

  it('cliente normal não muda: o robô segue o fluxo', async () => {
    const c = await semear()
    cenarios.push(c.contaId)
    await inserirEntrada(c, 'texto', 'oi')
    expect(await processarProximaMensagem(montar(c))).toBe('processada')
    expect(await statusConversa(c.conversaId)).toBe('ia')
    expect(JSON.stringify((await lerEnvios(c.conversaId)).at(-1)?.payload)).not.toContain('Vou te passar para uma pessoa')
  })
})
