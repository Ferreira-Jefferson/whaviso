// V5 (fase 1, Patrícia e Kenji): canal iFood de ponta a ponta até a fronteira. O iFood é um fetch
// FALSO plugado no adaptador real (`criarCanalIfood`): OAuth, polling de eventos, detalhe do pedido
// e acknowledgment, tudo simulado, sem rede. Prova que o pedido entra, aparece só na loja certa,
// segue as etapas e que a credencial guardada nunca aparece em resposta nem em log.
// O que só a produção prova: a conta de parceiro iFood homologada, o merchantId real e o formato
// exato dos eventos que o iFood manda (ver relatório da verificação V5).
import { Writable } from 'node:stream'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarCifra } from '@whaviso/shared/cifra'
import { criarCanalIfood, StubClienteCanal } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { pedidosRoutes } from '../pedidos'
import { criarRotasCanais } from './routes'
import type { DepsCanais } from './config'

const env = envSchema.parse({
  DATABASE_URL: 'postgresql://whaviso_api:whaviso_api_dev@127.0.0.1:5432/whaviso_dev',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_DESLIGADO: 'true',
})

const MERCHANT = 'merchant-SENTINELA-IFOOD-0123456789'
const SEGREDO_APP = 'segredo-do-app-ifood-NAO-VAZA'
const TELEFONE_CLIENTE = '11987654321'
const cifra = criarCifra('canais-master-key-v5-ifood-0123456789-abcdef')

interface Chamada { metodo: string; pathname: string; body: string | undefined }

/** iFood falso: um evento PLC por pedido novo na fila; ack remove o evento da fila. */
function ifoodFalso() {
  const chamadas: Chamada[] = []
  const fila: Array<{ eventoId: string; pedidoId: string; retirada: boolean }> = []
  const agora = () => new Date().toISOString()
  const fetchImpl = ((input: string | URL, init?: RequestInit) => {
    const url = new URL(input instanceof URL ? input.href : String(input))
    chamadas.push({ metodo: init?.method ?? 'GET', pathname: url.pathname, body: typeof init?.body === 'string' ? init.body : undefined })
    const json = (b: unknown, status = 200) =>
      Promise.resolve(new Response(b === null ? null : JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } }))
    if (url.pathname === '/authentication/v1.0/oauth/token') return json({ accessToken: 'tok-1', expiresIn: 3600 })
    if (url.pathname === '/events/v1.0/events:polling') {
      return fila.length ? json(fila.map((e) => ({ id: e.eventoId, code: 'PLC', orderId: e.pedidoId }))) : json(null, 204)
    }
    if (url.pathname === '/events/v1.0/events/acknowledgment') {
      const ids = (JSON.parse(String(init?.body)) as Array<{ id: string }>).map((x) => x.id)
      for (const id of ids) {
        const i = fila.findIndex((e) => e.eventoId === id)
        if (i >= 0) fila.splice(i, 1)
      }
      return json(null, 202)
    }
    if (url.pathname.startsWith('/order/v1.0/orders/')) {
      const id = url.pathname.split('/').pop()!
      const e = fila.find((x) => x.pedidoId === id)
      return json({
        id,
        createdAt: agora(),
        orderType: e?.retirada ? 'TAKEOUT' : 'DELIVERY',
        items: [{ name: 'Combo Sushi 20 peças', quantity: 1, unitPrice: 59.9 }, { name: 'Missoshiru', quantity: 2, unitPrice: 8.5 }],
        total: { deliveryFee: e?.retirada ? 0 : 6.0, subTotal: 76.9, orderAmount: e?.retirada ? 76.9 : 82.9 },
        // O iFood manda dados do cliente; o whaviso nunca os grava.
        customer: { name: 'Fulana do iFood', phone: { number: TELEFONE_CLIENTE } },
      })
    }
    return json({ erro: 'rota inesperada' }, 404)
  }) as unknown as typeof fetch
  return { chamadas, fila, fetchImpl }
}

const d = (await bancoAcessivel()) ? describe : describe.skip

d('V5: canal iFood de ponta a ponta (iFood falso)', () => {
  const cen = novoCenario()
  const ifood = ifoodFalso()
  const logs: string[] = []
  const destino = new Writable({ write(c: Buffer, _e, cb) { logs.push(c.toString('utf8')); cb() } })
  const deps: DepsCanais = {
    cifra,
    clientes: {
      ifood: criarCanalIfood({
        clientId: 'cli-id',
        clientSecret: SEGREDO_APP,
        fetchImpl: ifood.fetchImpl,
        resolverDns: async () => ['93.184.216.34'],
        agendar: () => () => {},
      }),
      outro: new StubClienteCanal(),
    },
  }
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', atendente = ''
  let lojaA = '', lojaB = ''

  const chamar = (user: string, loja: string, metodo: 'GET' | 'PUT' | 'POST', url: string, payload?: unknown) =>
    app.inject({
      method: metodo,
      url,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })
  const kanban = async (user: string, loja: string) => {
    const r = await chamar(user, loja, 'GET', '/v1/pedidos')
    expect(r.statusCode, r.body).toBe(200)
    return Object.values(r.json().colunas as Record<string, { itens: Array<Record<string, unknown>> }>).flatMap((c) => c.itens)
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    atendente = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    lojaA = await criarLoja(conta)
    lojaB = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    await criarMembro(conta, atendente, 'atendente', lojaA)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('v5-ifood', 'info', destino),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'canais', plugin: criarRotasCanais(deps) },
        { prefixo: 'pedidos', plugin: pedidosRoutes },
      ],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of [lojaA, lojaB]) {
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('conecta a loja A com o merchantId guardado só cifrado; a resposta mostra só os 4 últimos', async () => {
    const r = await chamar(dono, lojaA, 'PUT', '/v1/canais', { canal: 'ifood', credencial: MERCHANT, config: { rotulo: 'iFood Matriz' } })
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toMatchObject({ canal: 'ifood', ativo: true, ultimos4: '6789' })
    expect(r.body).not.toContain(MERCHANT)
    const { rows } = await poolSuper.query('select credencial_cifrada from public.canais_loja where loja_id = $1', [lojaA])
    expect(Buffer.from(rows[0].credencial_cifrada).includes(Buffer.from(MERCHANT))).toBe(false)
  })

  it('o pedido do iFood entra na loja A como origem ifood, sem dados do cliente, e a loja B não vê', async () => {
    ifood.fila.push({ eventoId: 'ev-1', pedidoId: 'ifood-ord-1', retirada: true }, { eventoId: 'ev-2', pedidoId: 'ifood-ord-2', retirada: false })
    const r = await chamar(dono, lojaA, 'POST', '/v1/canais/ifood/sincronizar')
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toEqual({ importados: 2, duplicados: 0, rejeitados: 0 })
    // O polling foi escopado pelo merchantId da loja e o iFood recebeu o ack dos dois eventos.
    expect(ifood.chamadas.filter((c) => c.pathname.endsWith('/acknowledgment')).map((c) => c.body).join()).toContain('ev-1')
    expect(ifood.fila).toHaveLength(0)

    const cartoes = await kanban(dono, lojaA)
    expect(cartoes).toHaveLength(2)
    for (const c of cartoes) {
      expect(c).toMatchObject({ origem: 'ifood', status: 'novo', cliente_nome: null })
      expect(String(c.codigo)).toMatch(/^IF-/)
    }
    expect(cartoes.map((c) => c.modalidade).sort()).toEqual(['entrega', 'retirada'])
    expect(cartoes.find((c) => c.modalidade === 'entrega')).toMatchObject({ total_centavos: 8290, qtd_itens: 2 })

    // Loja B (mesma conta) e outra conta não enxergam nada.
    expect(await kanban(dono, lojaB)).toHaveLength(0)
    // O atendente da loja A vê os pedidos que chegaram (a operação do dia), mas não mexe no canal.
    expect(await kanban(atendente, lojaA)).toHaveLength(2)
    expect((await chamar(atendente, lojaA, 'GET', '/v1/canais')).statusCode).toBe(403)

    // Nada do cliente do iFood foi gravado.
    const detalhe = await chamar(dono, lojaA, 'GET', `/v1/pedidos/${cartoes[0]!.id as string}`)
    expect(detalhe.json().cliente).toBeNull()
    expect(detalhe.body).not.toContain(TELEFONE_CLIENTE)
    expect(detalhe.body).not.toContain('Fulana')
    const { rows } = await poolSuper.query(
      `select count(*)::int as n from public.pedidos where loja_id = $1 and (observacao ilike '%Fulana%' or observacao ilike $2)`,
      [lojaA, `%${TELEFONE_CLIENTE}%`],
    )
    expect(rows[0].n).toBe(0)
  })

  it('o pedido de retirada do iFood segue as etapas até entregue e fecha o dia', async () => {
    const cartao = (await kanban(dono, lojaA)).find((c) => c.modalidade === 'retirada')!
    const id = cartao.id as string
    for (const para of ['em_preparo', 'pronto', 'entregue']) {
      const r = await chamar(atendente, lojaA, 'POST', `/v1/pedidos/${id}/status`, { para, ...(para === 'entregue' ? { forma_pagamento: 'dinheiro' } : {}) })
      expect(r.statusCode, r.body).toBe(200)
      expect(r.json().status).toBe(para)
    }
    const final = await chamar(dono, lojaA, 'GET', `/v1/pedidos/${id}`)
    expect(final.json()).toMatchObject({ status: 'entregue', origem: 'ifood', modalidade: 'retirada' })
    expect(final.json().entregue_em).not.toBeNull()
    // O pedido de entrega do iFood continua novo: cada pedido anda sozinho.
    const outro = (await kanban(dono, lojaA)).find((c) => c.modalidade === 'entrega')!
    expect(outro.status).toBe('novo')
    // Outra loja não move o pedido da A (404).
    const cruzado = await chamar(dono, lojaB, 'POST', `/v1/pedidos/${outro.id as string}/status`, { para: 'em_preparo' })
    expect(cruzado.statusCode).toBe(404)
  })

  it('o mesmo pedido que o iFood reentrega não duplica', async () => {
    ifood.fila.push({ eventoId: 'ev-3', pedidoId: 'ifood-ord-1', retirada: true })
    const r = await chamar(dono, lojaA, 'POST', '/v1/canais/ifood/sincronizar')
    expect(r.json()).toEqual({ importados: 0, duplicados: 1, rejeitados: 0 })
    expect(await kanban(dono, lojaA)).toHaveLength(2)
  })

  it('credencial do canal, segredo do app e telefone do cliente nunca aparecem em resposta nem em log', async () => {
    const respostas = [
      (await chamar(dono, lojaA, 'GET', '/v1/canais')).body,
      (await chamar(dono, lojaA, 'GET', '/v1/canais/pedidos')).body,
      JSON.stringify(await kanban(dono, lojaA)),
    ]
    for (const corpo of respostas) {
      expect(corpo).not.toContain(MERCHANT)
      expect(corpo).not.toContain(SEGREDO_APP)
      expect(corpo).not.toContain(TELEFONE_CLIENTE)
    }
    const tudo = logs.join('\n')
    for (const s of [MERCHANT, SEGREDO_APP, TELEFONE_CLIENTE, 'Fulana']) expect(tudo).not.toContain(s)
  })

  it('o iFood fora do ar vira mensagem clara ao dono e não derruba a loja', async () => {
    const falha = criarCanalIfood({
      clientId: 'cli-id', clientSecret: SEGREDO_APP,
      fetchImpl: (async () => new Response('erro interno do iFood com ' + SEGREDO_APP, { status: 500 })) as typeof fetch,
      resolverDns: async () => ['93.184.216.34'], agendar: () => () => {},
    })
    const original = deps.clientes.ifood
    deps.clientes.ifood = falha
    try {
      const r = await chamar(dono, lojaA, 'POST', '/v1/canais/ifood/sincronizar')
      expect(r.statusCode).toBe(502)
      expect(r.json().error.message).toBe('Não foi possível consultar o canal agora; tente de novo')
      expect(r.body).not.toContain(SEGREDO_APP)
      expect((await chamar(dono, lojaA, 'GET', '/v1/canais')).json().canais[0].ultimo_erro).not.toContain(SEGREDO_APP)
    } finally {
      deps.clientes.ifood = original
    }
  })
})
