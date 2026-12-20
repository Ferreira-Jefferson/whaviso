// cida-r14-001: a forma de pagamento escolhida no WhatsApp chega ao pedido (forma e troco).
// Motor real sob o role whaviso_atendente, sem LLM e sem Meta.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, limpar, MASTER_KEY, poolAtendente, poolSuper, semear,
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

async function ateEndereco(c: Cenario) {
  for (const [tipo, v] of [['texto', 'oi'], ['texto', '1'], ['texto', '1'], ['texto', '1'], ['texto', '0'], ['interativo', 'conf:ok'], ['interativo', 'end:ultimo']] as const) {
    await turno(c, tipo, v)
  }
}

async function pagamentoDoPedido(c: Cenario) {
  const { rows } = await poolSuper.query('select forma_pagamento, troco_para_centavos from public.pedidos where loja_id = $1', [c.lojaId])
  return rows
}

describe.skipIf(!online)('atendente: forma de pagamento no pedido', () => {
  it('dinheiro com troco: pergunta o troco e grava forma e valor', async () => {
    const c = await semear()
    cenarios.push(c.contaId)
    await ateEndereco(c)
    await turno(c, 'interativo', 'pag:dinheiro')
    expect(await pagamentoDoPedido(c)).toHaveLength(0)
    await turno(c, 'texto', '50')
    expect(await pagamentoDoPedido(c)).toEqual([{ forma_pagamento: 'dinheiro', troco_para_centavos: 5000 }])
  })

  it('dinheiro sem troco: grava só a forma', async () => {
    const c = await semear()
    cenarios.push(c.contaId)
    await ateEndereco(c)
    await turno(c, 'interativo', 'pag:dinheiro')
    await turno(c, 'texto', 'sem troco')
    expect(await pagamentoDoPedido(c)).toEqual([{ forma_pagamento: 'dinheiro', troco_para_centavos: null }])
  })

  it('cartão na entrega grava a forma e nenhum troco', async () => {
    const c = await semear()
    cenarios.push(c.contaId)
    await ateEndereco(c)
    await turno(c, 'interativo', 'pag:cartao')
    expect(await pagamentoDoPedido(c)).toEqual([{ forma_pagamento: 'outro', troco_para_centavos: null }])
  })
})
