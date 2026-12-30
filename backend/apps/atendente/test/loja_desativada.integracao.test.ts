// Loja desativada pelo dono ou suspensa pela plataforma: o atendente não recebe pedido, avisa o
// cliente uma vez, sem dizer o motivo, e volta ao normal quando a loja volta. Motor real, sem LLM.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, lerEnvios, lerPedidos, limpar, MASTER_KEY, poolAtendente, poolSuper,
  processadaEm, semear, setContexto, type Cenario,
} from './db'

const online = await bancoAcessivel()
const deps: DepsMotor = {
  pool: poolAtendente, logger: criarLogger('atendente-teste', 'silent'), registry: criarRegistry(),
  pixDecifra: criarPixDecifra(MASTER_KEY), mapas: null,
}
const AVISO = 'Olá! No momento não estamos recebendo pedidos por aqui.'

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

async function cenario(): Promise<Cenario> {
  const c = await semear()
  cenarios.push(c.contaId)
  return c
}

async function turno(c: Cenario, tipo: 'texto' | 'interativo', conteudo: string) {
  const id = await inserirEntrada(c, tipo, conteudo)
  expect(await processarProximaMensagem({ ...deps, conversaId: c.conversaId })).toBe('processada')
  expect(await processadaEm(id)).not.toBeNull()
}

const textos = async (c: Cenario) => (await lerEnvios(c.conversaId)).map((e) => (e.payload as { texto?: string }).texto ?? '')

const desligar = (lojaId: string, como: 'desativada' | 'suspensa') =>
  poolSuper.query(
    como === 'desativada' ? 'update public.lojas set ativo = false where id = $1' : 'update public.lojas set suspensa = true where id = $1',
    [lojaId],
  )
const religar = (lojaId: string) => poolSuper.query('update public.lojas set ativo = true, suspensa = false where id = $1', [lojaId])

describe.skipIf(!online)('atendente: loja desativada ou suspensa', () => {
  it.each(['desativada', 'suspensa'] as const)('loja %s: avisa uma vez, não cria pedido e volta ao normal', async (como) => {
    const c = await cenario()
    await setContexto(c.conversaId, {
      etapa: 'pagamento',
      carrinho: [{ item_id: c.cardapio.burger, quantidade: 1, opcoes_ids: [c.cardapio.pequena] }],
      endereco_id: c.enderecoId,
    })
    await desligar(c.lojaId, como)

    await turno(c, 'interativo', 'pag:cartao')
    await turno(c, 'texto', 'oi?')
    expect(await textos(c)).toEqual([AVISO])
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)

    await religar(c.lojaId)
    await turno(c, 'interativo', 'pag:cartao')
    expect(await lerPedidos(c.lojaId)).toHaveLength(1)

    // Pedido já feito continua respondendo com a loja fora do ar.
    await desligar(c.lojaId, como)
    const antes = (await textos(c)).length
    await turno(c, 'texto', 'e o meu pedido?')
    const depois = await textos(c)
    expect(depois.length).toBeGreaterThan(antes)
    expect(depois.at(-1)).not.toBe(AVISO)
  })
})
