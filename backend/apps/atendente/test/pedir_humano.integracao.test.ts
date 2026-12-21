// Pedir uma pessoa no menu do atendente passa a conversa à equipe na primeira vez, sem esperar
// falhas seguidas (joana-r10-003). Prova pelo motor real, sob o role whaviso_atendente.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, lerEnvios, limpar, MASTER_KEY, poolAtendente, semear, statusConversa,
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

describe.skipIf(!online)('atendente: pedido de humano no menu', () => {
  it.each(['quero falar com uma atendente humana', 'falar com atendente', 'Humano, por favor!', 'quero uma pessoa'])(
    'texto "%s" no menu de categorias transfere na primeira vez e confirma ao cliente',
    async (frase) => {
      const c = await semear()
      cenarios.push(c.contaId)
      const deps: DepsMotor = { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas: null }
      await inserirEntrada(c, 'texto', 'oi')
      expect(await processarProximaMensagem(deps)).toBe('processada')
      expect(await statusConversa(c.conversaId)).toBe('ia')

      await inserirEntrada(c, 'texto', frase)
      expect(await processarProximaMensagem(deps)).toBe('processada')
      expect(await statusConversa(c.conversaId)).toBe('humano')
      const envios = await lerEnvios(c.conversaId)
      expect(JSON.stringify(envios.at(-1)?.payload)).toContain('pessoa da loja')
    },
  )

  it.each(['quero 2 marmitas pra gente', 'uma pizza pra gente'])('texto "%s" não transfere a conversa', async (frase) => {
    const c = await semear()
    cenarios.push(c.contaId)
    const deps: DepsMotor = { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas: null }
    await inserirEntrada(c, 'texto', 'oi')
    expect(await processarProximaMensagem(deps)).toBe('processada')
    await inserirEntrada(c, 'texto', frase)
    expect(await processarProximaMensagem(deps)).toBe('processada')
    expect(await statusConversa(c.conversaId)).toBe('ia')
  })
})
