// Quem responde a uma campanha pedindo para sair é marcado como recusado (o mesmo campo da ficha do
// cliente), sem atrapalhar pedido em andamento, e consegue voltar. Motor real, sem LLM.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, lerEnvios, limpar, MASTER_KEY, poolAtendente, poolSuper,
  processadaEm, semear, setContexto, type Cenario, type OpcoesCenario,
} from './db'

const online = await bancoAcessivel()
const deps: DepsMotor = {
  pool: poolAtendente, logger: criarLogger('atendente-teste', 'silent'), registry: criarRegistry(),
  pixDecifra: criarPixDecifra(MASTER_KEY), mapas: null,
}
const SAIU = 'Pronto, você não vai mais receber nossas promoções. Os avisos dos seus pedidos continuam. Para voltar, responda QUERO PROMOÇÕES.'
const VOLTOU = 'Pronto, você voltou a receber nossas promoções. Para parar, responda PARAR PROMOÇÕES.'

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

async function cenario(op: OpcoesCenario = {}): Promise<Cenario> {
  const c = await semear(op)
  cenarios.push(c.contaId)
  return c
}

/** Mensagem que o cliente já recebeu: de campanha ou um aviso qualquer. */
async function recebeu(c: Cenario, chave: string, haDias = 0) {
  await poolSuper.query(
    `insert into public.envios (loja_id, numero_whatsapp_id, cliente_id, destinatario_hash, payload, dedupe_chave, status, enviado_em, criado_em)
     values ($1,$2,$3,$4,'{"tipo":"texto","texto":"x"}', $5, 'enviado', now() - make_interval(days => $6), now() - make_interval(days => $6))`,
    [c.lojaId, c.numeroId, c.clienteId, c.telefoneHash, chave, haDias],
  )
}
const campanha = (c: Cenario, haDias = 0) => recebeu(c, `campanha:x:${c.clienteId}:${haDias}`, haDias)

async function turno(c: Cenario, conteudo: string) {
  const id = await inserirEntrada(c, 'texto', conteudo)
  expect(await processarProximaMensagem({ ...deps, conversaId: c.conversaId })).toBe('processada')
  expect(await processadaEm(id)).not.toBeNull()
}

const textos = async (c: Cenario) => (await lerEnvios(c.conversaId)).map((e) => (e.payload as { texto?: string }).texto ?? '')

async function recusou(c: Cenario): Promise<boolean> {
  const r = await poolSuper.query('select opt_out_marketing, origem from public.cliente_consentimento where cliente_id = $1', [c.clienteId])
  if (r.rows[0]) expect(r.rows[0].origem).toBe('cliente_whatsapp')
  return r.rows[0]?.opt_out_marketing === true
}

describe.skipIf(!online)('atendente: sair das campanhas', () => {
  it.each(['sair', 'PARAR!', 'Pare.'])('"%s" depois de uma campanha recusa e confirma; volta quando pede', async (palavra) => {
    const c = await cenario()
    await campanha(c)

    await turno(c, palavra)
    expect(await recusou(c)).toBe(true)
    expect(await textos(c)).toEqual([SAIU])

    await turno(c, 'Quero promoções')
    expect(await recusou(c)).toBe(false)
    expect((await textos(c)).at(-1)).toBe(VOLTOU)
  })

  it.each(['parar promoções', 'Não quero mais receber propaganda', 'quero sair da lista, por favor'])(
    '"%s" vale mesmo sem campanha recente e com pedido em montagem', async (frase) => {
      const c = await cenario()
      const carrinho = [{ item_id: c.cardapio.suco, quantidade: 1, opcoes_ids: [] }]
      await setContexto(c.conversaId, { etapa: 'pagamento', carrinho, endereco_id: c.enderecoId })

      await turno(c, frase)
      expect(await recusou(c)).toBe(true)
      expect(await textos(c)).toEqual([SAIU])
      const ctx = await poolSuper.query('select contexto from public.conversas where id = $1', [c.conversaId])
      expect(ctx.rows[0].contexto.carrinho).toHaveLength(1)
    })

  it('"sair" no meio de um pedido não recusa campanha', async () => {
    const c = await cenario()
    await campanha(c, 1)
    await recebeu(c, 'fluxo:1')
    await turno(c, 'sair')
    expect(await recusou(c)).toBe(false)

    // Campanha que chega enquanto o pedido está sendo montado: segue sendo conversa do pedido.
    await setContexto(c.conversaId, {
      etapa: 'pagamento', carrinho: [{ item_id: c.cardapio.suco, quantidade: 1, opcoes_ids: [] }], endereco_id: c.enderecoId,
    })
    await campanha(c)
    await turno(c, 'parar')
    expect(await recusou(c)).toBe(false)
  })

  it('"sair" sem campanha, ou com campanha antiga, segue o fluxo', async () => {
    const c = await cenario()
    await turno(c, 'sair')
    expect(await recusou(c)).toBe(false)

    const d = await cenario()
    await campanha(d, 30)
    await turno(d, 'sair')
    expect(await recusou(d)).toBe(false)
  })

  it('com a conversa nas mãos de uma pessoa, só a frase inequívoca vale', async () => {
    const c = await cenario({ statusConversa: 'humano' })
    await campanha(c)
    const id = await inserirEntrada(c, 'texto', 'sair')
    await processarProximaMensagem({ ...deps, conversaId: c.conversaId })
    expect(await processadaEm(id)).not.toBeNull()
    expect(await recusou(c)).toBe(false)

    await turno(c, 'parar de enviar promoções')
    expect(await recusou(c)).toBe(true)
    expect(await textos(c)).toEqual([SAIU])
  })
})
