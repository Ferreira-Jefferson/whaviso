// Fila de entrada e saldo de estoque no atendente: o cliente é avisado do saldo antes do pedido, e uma
// mensagem que falha não segura as mensagens das outras conversas. Motor real, sem LLM nem Meta.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, drenarInbound, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, contexto, fecharPools, inserirEntrada, lerEnvios, lerPedidos, limpar, MASTER_KEY, poolAtendente, poolSuper,
  processadaEm, semear, setContexto, statusConversa, type Cenario,
} from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-teste', 'silent')
const registry = criarRegistry()
const pixDecifra = criarPixDecifra(MASTER_KEY)
const base: DepsMotor = { pool: poolAtendente, logger, registry, pixDecifra, mapas: null }

const cenarios: string[] = []
afterEach(async () => {
  await poolSuper.query('drop trigger if exists trg_teste_falha_pedido on public.pedidos')
  await poolSuper.query('drop trigger if exists trg_teste_falha_envio on public.envios')
  await poolSuper.query('drop function if exists public.teste_falha_loja()')
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

async function cenario(saldo: number | null = null): Promise<Cenario> {
  const c = await semear()
  cenarios.push(c.contaId)
  if (saldo !== null) await definirSaldo(c, saldo)
  return c
}

async function definirSaldo(c: Cenario, saldo: number) {
  await poolSuper.query('update public.itens set controla_estoque = true, quantidade_disponivel = $2 where id = $1', [c.cardapio.burger, saldo])
}

async function turno(c: Cenario, tipo: 'texto' | 'interativo', conteudo: string) {
  await inserirEntrada(c, tipo, conteudo)
  expect(await processarProximaMensagem({ ...base, conversaId: c.conversaId })).toBe('processada')
}

async function ultimaResposta(c: Cenario): Promise<string> {
  const p = (await lerEnvios(c.conversaId)).at(-1)!.payload as { texto?: string }
  return p.texto ?? ''
}

function carrinhoNoPagamento(c: Cenario, quantidade: number) {
  return setContexto(c.conversaId, {
    etapa: 'pagamento',
    carrinho: [{ item_id: c.cardapio.burger, quantidade, opcoes_ids: [c.cardapio.pequena] }],
    endereco_id: c.enderecoId,
  })
}

/** Faz toda escrita da loja na tabela dar erro, para simular uma mensagem que sempre falha. */
async function quebrar(tabela: 'pedidos' | 'envios', lojaId: string) {
  // eslint-disable-next-line whaviso/sem-sql-interpolado -- DDL de teste não aceita parâmetro; o id vem da própria semente
  await poolSuper.query(`create or replace function public.teste_falha_loja() returns trigger language plpgsql as $f$
    begin if new.loja_id = '${lojaId}'::uuid then raise exception 'falha de teste'; end if; return new; end $f$`)
  await poolSuper.query(
    tabela === 'pedidos'
      ? `create constraint trigger trg_teste_falha_pedido after insert on public.pedidos deferrable initially deferred for each row execute function public.teste_falha_loja()`
      : `create trigger trg_teste_falha_envio before insert on public.envios for each row execute function public.teste_falha_loja()`,
  )
}

describe.skipIf(!online)('atendente: saldo de estoque', () => {
  it('ao escolher mais do que há, avisa o saldo e ajusta o carrinho', async () => {
    const c = await cenario(1)
    for (const passo of ['oi', '1', '1', '1']) await turno(c, 'texto', passo)
    await turno(c, 'interativo', 'conf:mais')
    for (const passo of ['1', '1', '1']) await turno(c, 'texto', passo)
    expect(await ultimaResposta(c)).toContain('Só temos 1 de Burger. Quer 1?')
    expect((await contexto(c.conversaId))['carrinho']).toHaveLength(1)
  })

  it('saldo que acabou antes do pagamento: pergunta a quantidade e cria o pedido com o que há', async () => {
    const c = await cenario(2)
    await carrinhoNoPagamento(c, 3)
    await turno(c, 'interativo', 'pag:cartao')
    expect(await ultimaResposta(c)).toContain('Só temos 2 de Burger. Quer 2?')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
    await turno(c, 'interativo', 'conf:ok')
    await turno(c, 'interativo', 'end:ultimo')
    await turno(c, 'interativo', 'pag:cartao')
    expect((await lerPedidos(c.lojaId))[0]!.subtotal_centavos).toBe(4000)
  })

  it('outro pedido leva o saldo durante o fechamento: o cliente é perguntado de novo', async () => {
    const c = await cenario(2)
    await carrinhoNoPagamento(c, 2)
    const outro = await poolSuper.connect()
    try {
      await outro.query('begin')
      await outro.query('update public.itens set quantidade_disponivel = 1 where id = $1', [c.cardapio.burger])
      const emCurso = turno(c, 'interativo', 'pag:cartao')
      await new Promise((r) => setTimeout(r, 800))
      await outro.query('commit')
      await emCurso
    } finally {
      outro.release()
    }
    expect(await ultimaResposta(c)).toContain('Só temos 1 de Burger. Quer 1?')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
    expect(await statusConversa(c.conversaId)).toBe('ia')
  })
})

describe.skipIf(!online)('atendente: mensagem que sempre falha', () => {
  for (const tabela of ['pedidos', 'envios'] as const) {
    it(`erro em ${tabela}: as outras lojas seguem e a conversa passa para uma pessoa`, async () => {
      const ruim = await cenario()
      const boa = await cenario()
      await carrinhoNoPagamento(ruim, 1)
      await quebrar(tabela, ruim.lojaId)
      const presa = await inserirEntrada(ruim, 'interativo', 'pag:cartao')
      const outra = await inserirEntrada(boa, 'texto', 'oi')

      await drenarInbound(base)
      expect(await processadaEm(outra)).not.toBeNull()
      expect(await processadaEm(presa)).toBeNull()

      await drenarInbound(base)
      await drenarInbound(base)
      expect(await processadaEm(presa)).not.toBeNull()
      expect(await statusConversa(ruim.conversaId)).toBe('humano')
      if (tabela === 'pedidos') expect(await ultimaResposta(ruim)).toContain('passar para uma pessoa')
    })
  }
})
