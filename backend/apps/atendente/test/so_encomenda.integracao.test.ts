// Item só por encomenda (patricia-l9-so-encomenda): o atendente não oferece "para agora" quando o carrinho
// tem um item marcado, e pede a data direto. Sem a marca, nada muda. Motor real, relógio falso, sem LLM nem Meta.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, lerEnvios, lerPedidos, limpar, MASTER_KEY, poolAtendente, poolSuper, semear,
  type Cenario,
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

const AGORA = new Date('2026-12-16T15:00:00Z') // 12:00 em São Paulo

async function turno(c: Cenario, tipo: 'texto' | 'interativo', conteudo: string) {
  await inserirEntrada(c, tipo, conteudo)
  const deps: DepsMotor = { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas: null, agora: () => AGORA }
  expect(await processarProximaMensagem(deps)).toBe('processada')
}

async function textos(c: Cenario): Promise<string[]> {
  const envios = await lerEnvios(c.conversaId)
  return envios.map((e) => {
    const p = e.payload as { texto?: string; corpo?: string }
    return p.texto ?? p.corpo ?? JSON.stringify(p)
  })
}

async function ultimaResposta(c: Cenario): Promise<string> {
  const t = await textos(c)
  return t[t.length - 1]!
}

/** Monta o carrinho (Burger pequeno, R$ 20,00) e confirma. */
async function ateConfirmar(c: Cenario) {
  await turno(c, 'texto', 'oi')
  await turno(c, 'texto', '1')
  await turno(c, 'texto', '1')
  await turno(c, 'texto', '1') // tamanho pequeno
  await turno(c, 'texto', '0')
  await turno(c, 'interativo', 'conf:ok')
}

async function cenario(config: { antecedencia?: number | null; sinal?: number | null } | null, soEncomenda: boolean) {
  const c = await semear()
  cenarios.push(c.contaId)
  if (config) {
    await poolSuper.query(
      `insert into public.agendamento_config (loja_id, modo, antecedencia_min_horas, sinal_percentual)
       values ($1, 'desligado', $2, $3)
       on conflict (loja_id) do update set antecedencia_min_horas = $2, sinal_percentual = $3`,
      [c.lojaId, config.antecedencia ?? null, config.sinal ?? null],
    )
  }
  await poolSuper.query('update public.itens set so_encomenda = $2 where loja_id = $1', [c.lojaId, soEncomenda])
  return c
}

describe.skipIf(!online)('atendente: item só por encomenda', () => {
  it('com a marca e a loja com antecedência: pula "para agora" e pede a data', async () => {
    const c = await cenario({ antecedencia: 48, sinal: null }, true)
    await ateConfirmar(c)
    const r = await ultimaResposta(c)
    expect(r).toContain('só por encomenda')
    expect(r).toContain('2 dias de antecedência')
    expect(r).toContain('Para qual dia e horário')
    expect(r).not.toContain('para agora')
    // A data segue a mesma regra: antes da antecedência a loja recusa.
    await turno(c, 'texto', 'amanhã às 10h')
    expect(await ultimaResposta(c)).toContain('A primeira data possível é 18/12 às 12h')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
  })

  it('com a marca e a loja sem regra de encomenda: ainda pede a data e grava agendado_para', async () => {
    const c = await cenario(null, true)
    await ateConfirmar(c)
    expect(await ultimaResposta(c)).toContain('Para qual dia e horário')
    await turno(c, 'texto', '22/12 às 10h')
    await turno(c, 'interativo', 'end:ultimo')
    await turno(c, 'interativo', 'pag:dinheiro')
    const [p] = await lerPedidos(c.lojaId)
    const { rows } = await poolSuper.query('select agendado_para from public.pedidos where id = $1', [p!.id])
    expect(new Date(rows[0].agendado_para).toISOString()).toBe('2026-12-22T13:00:00.000Z')
  })

  it('sem a marca, nada muda: a loja com antecedência ainda pergunta se é para agora', async () => {
    const c = await cenario({ antecedencia: 48, sinal: null }, false)
    await ateConfirmar(c)
    const r = await ultimaResposta(c)
    expect(r).toContain('para agora')
    expect(r).not.toContain('só por encomenda')
  })

  it('sem a marca e sem regra: segue direto para o endereço, para agora', async () => {
    const c = await cenario(null, false)
    await ateConfirmar(c)
    expect(await ultimaResposta(c)).toContain('último endereço')
  })
})
