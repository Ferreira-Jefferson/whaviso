// Integracao do despacho basico: atribuir motoboy, compor/reordenar/despachar/concluir/cancelar corrida,
// isolamento entre lojas; ao despachar, os pedidos preparados vao a `saiu_entrega`. Roda no Postgres LOCAL
// whaviso_dev com a app real; se offline, pula.
import { randomUUID } from 'node:crypto'
import type { InjectOptions } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarLogger } from '@whaviso/shared/logger'
import { despachoRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[despacho] banco inacessivel: integracao PULADA.')

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
type Resp = { status: number; corpo: any; body: string }

async function q<T = { id: string }>(sql: string, params: unknown[]): Promise<T> {
  return (await poolSuper.query(sql, params)).rows[0] as T
}

d('modulo despacho', () => {
  const cenario = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', atendente = '', donoB = ''
  let lojaA = '', lojaB = ''
  let zonaA = '', motoboyA = '', motoboyInativo = '', motoboyB = ''

  async function motoboy(loja: string, nome: string, ativo = true): Promise<string> {
    const cargo = (await q("select id from public.cargos where chave = 'motoboy' and loja_id is null", [])).id
    const pessoa = (await q(
      'insert into public.pessoas (loja_id, nome, cargo_id) values ($1,$2,$3) returning id', [loja, nome, cargo],
    )).id
    return (await q(
      'insert into public.motoboys (loja_id, nome, pessoa_id, ativo) values ($1,$2,$3,$4) returning id',
      [loja, nome, pessoa, ativo],
    )).id
  }

  async function pedido(
    loja: string,
    o: { status?: string; modalidade?: string; zona?: string | null; taxa?: number; pagamento?: string; troco?: number } = {},
  ): Promise<string> {
    // Por padrao o pedido cai numa zona da loja (dentro da area); `zona: null` deixa fora da area.
    const zona = o.zona === undefined ? (loja === lojaA ? zonaA : null) : o.zona
    const taxa = o.taxa ?? 0
    return (await q(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, taxa_entrega_centavos, total_centavos,
                                   zona_id, forma_pagamento, troco_para_centavos)
       values ($1,$2,$3::status_pedido,$4::modalidade_pedido,2000,$6,2000+$6,$5,$7,$8) returning id`,
      [loja, `D${randomUUID().slice(0, 8)}`, o.status ?? 'em_preparo', o.modalidade ?? 'entrega', zona, taxa,
        o.pagamento ?? null, o.troco ?? null],
    )).id
  }

  const estado = async (id: string) =>
    (await q<{ status: string; motoboy_id: string | null; motoboy_nome: string | null; corrida_id: string | null; ordem_parada: number | null }>(
      'select status, motoboy_id, motoboy_nome, corrida_id, ordem_parada from public.pedidos where id = $1', [id],
    ))

  async function chamar(
    user: string, loja: string, metodo: NonNullable<InjectOptions['method']>, url: string, corpo?: unknown,
  ): Promise<Resp> {
    const res = await app.inject({
      method: metodo, url: `/v1/despacho${url}`,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      ...(corpo === undefined ? {} : { payload: corpo as object }),
    })
    return { status: res.statusCode, corpo: res.body ? res.json() : null, body: res.body }
  }
  const A = (m: NonNullable<InjectOptions['method']>, url: string, corpo?: unknown) => chamar(dono, lojaA, m, url, corpo)

  beforeAll(async () => {
    dono = await criarUsuario(cenario)
    atendente = await criarUsuario(cenario)
    donoB = await criarUsuario(cenario)
    const contaA = await criarConta(cenario, dono)
    const contaB = await criarConta(cenario, donoB)
    lojaA = await criarLoja(contaA)
    lojaB = await criarLoja(contaB)
    await criarMembro(contaA, dono, 'dono', null)
    await criarMembro(contaA, atendente, 'atendente', lojaA)
    await criarMembro(contaB, donoB, 'dono', null)
    zonaA = (await q(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1,'Centro','bairro','Centro',500,700) returning id`, [lojaA],
    )).id
    motoboyA = await motoboy(lojaA, 'Joao Entregador')
    motoboyInativo = await motoboy(lojaA, 'Ze Inativo', false)
    motoboyB = await motoboy(lojaB, 'Outro da B')
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env, pool: poolApi, logger: criarLogger('despacho-teste', 'silent'), verificador: verificadorFake,
      modulos: [{ prefixo: 'despacho', plugin: despachoRoutes }],
    })
    await app.ready()
  })

  afterAll(async () => {
    if (app) await app.close()
    await poolSuper.query('delete from public.eventos where loja_id = any($1)', [[lojaA, lojaB]])
    await limpar(cenario)
    await fecharPools()
  })

  it('atribui motoboy ao pedido com snapshot do nome, sem mexer no status', async () => {
    const p = await pedido(lojaA)
    const r = await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA })
    expect(r.status, r.body).toBe(200)
    expect(r.corpo).toMatchObject({ pedido_id: p, motoboy_id: motoboyA, motoboy_nome: 'Joao Entregador' })
    await poolSuper.query("update public.pessoas set nome = 'Renomeado' where loja_id = $1 and nome = 'Joao Entregador'", [lojaA])
    expect(await estado(p)).toMatchObject({ status: 'em_preparo', motoboy_nome: 'Joao Entregador' })
    await poolSuper.query("update public.pessoas set nome = 'Joao Entregador' where loja_id = $1 and nome = 'Renomeado'", [lojaA])
    const ev = await q<{ n: number }>("select count(*)::int as n from public.eventos where entidade_id = $1 and tipo = 'pedido.motoboy_atribuido'", [p])
    expect(ev.n).toBe(1)
  })

  it('rejeita motoboy inativo (422), de outra loja (404), retirada (422) e pedido entregue (409)', async () => {
    const p = await pedido(lojaA)
    expect((await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyInativo })).corpo.error.code).toBe('motoboy_inativo')
    expect((await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyB })).status).toBe(404)
    const ret = await pedido(lojaA, { modalidade: 'retirada' })
    const r1 = await A('POST', `/pedidos/${ret}/motoboy`, { motoboy_id: motoboyA })
    expect(r1.status).toBe(422)
    expect(r1.corpo.error.code).toBe('pedido_nao_entrega')
    const ent = await pedido(lojaA, { status: 'entregue' })
    const r2 = await A('POST', `/pedidos/${ent}/motoboy`, { motoboy_id: motoboyA })
    expect(r2.status).toBe(409)
    expect(r2.corpo.error.code).toBe('pedido_entregue')
    const ras = await pedido(lojaA, { status: 'rascunho' })
    expect((await A('POST', `/pedidos/${ras}/motoboy`, { motoboy_id: motoboyA })).corpo.error.code).toBe('pedido_nao_despachavel')
  })

  it('troca e remove motoboy com auditoria; corpo com loja_id forjado e 400', async () => {
    const p = await pedido(lojaA)
    const outro = await motoboy(lojaA, 'Maria Moto')
    await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA })
    expect((await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: outro })).status).toBe(200)
    expect((await estado(p)).motoboy_id).toBe(outro)
    const rem = await A('POST', `/pedidos/${p}/motoboy/remover`)
    expect(rem.corpo).toMatchObject({ motoboy_id: null, motoboy_nome: null })
    const tipos = (await poolSuper.query('select tipo from public.eventos where entidade_id = $1 order by id', [p])).rows.map((r) => r.tipo)
    expect(tipos).toEqual(['pedido.motoboy_atribuido', 'pedido.motoboy_trocado', 'pedido.motoboy_removido'])
    const forjado = await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA, loja_id: lojaB })
    expect(forjado.status).toBe(400)
  })

  it('ciclo da corrida: compor, reordenar, despachar (idempotente), concluir; valor do motoboy da zona', async () => {
    const p1 = await pedido(lojaA, { zona: zonaA, status: 'pronto', pagamento: 'pix' })
    const p2 = await pedido(lojaA, { zona: zonaA, status: 'pronto', pagamento: 'pix' })
    const p3 = await pedido(lojaA, { status: 'novo', pagamento: 'pix' })
    const c = await A('POST', '/corridas', { pedido_ids: [p1, p2] })
    expect(c.status, c.body).toBe(201)
    const id = c.corpo.id
    expect(c.corpo).toMatchObject({ status: 'montando', sugerida: false, cancelada: false, valor_motoboy_total_centavos: 1400 })
    expect(c.corpo.paradas.map((x: { pedido_id: string; ordem_parada: number }) => [x.pedido_id, x.ordem_parada])).toEqual([[p1, 1], [p2, 2]])

    // Despachar sem motoboy: 422.
    expect((await A('POST', `/corridas/${id}/despachar`)).corpo.error.code).toBe('corrida_sem_motoboy')

    const add = await A('POST', `/corridas/${id}/pedidos`, { pedido_ids: [p3] })
    expect(add.corpo.paradas.map((x: { ordem_parada: number }) => x.ordem_parada)).toEqual([1, 2, 3])

    // Reordenar exige a lista completa, sem repetir.
    expect((await A('PUT', `/corridas/${id}/ordem`, { pedido_ids: [p3, p1] })).corpo.error.code).toBe('ordem_invalida')
    expect((await A('PUT', `/corridas/${id}/ordem`, { pedido_ids: [p3, p3, p1] })).corpo.error.code).toBe('ordem_invalida')
    const ord = await A('PUT', `/corridas/${id}/ordem`, { pedido_ids: [p3, p1, p2] })
    expect(ord.corpo.paradas.map((x: { pedido_id: string }) => x.pedido_id)).toEqual([p3, p1, p2])

    // Remover renumera sem buracos.
    const rem = await A('POST', `/corridas/${id}/pedidos/${p1}/remover`)
    expect(rem.corpo.paradas.map((x: { ordem_parada: number }) => x.ordem_parada)).toEqual([1, 2])
    expect(await estado(p1)).toMatchObject({ corrida_id: null, ordem_parada: null })
    await A('POST', `/corridas/${id}/pedidos`, { pedido_ids: [p1] })

    // Motoboy da corrida propaga a todos.
    const mot = await A('POST', `/corridas/${id}/motoboy`, { motoboy_id: motoboyA })
    expect(mot.corpo.motoboy_nome).toBe('Joao Entregador')
    for (const p of [p1, p2, p3]) expect(await estado(p)).toMatchObject({ motoboy_id: motoboyA, motoboy_nome: 'Joao Entregador' })

    // Pedido na corrida: atribuicao individual e 409.
    expect((await A('POST', `/pedidos/${p1}/motoboy`, { motoboy_id: motoboyA })).corpo.error.code).toBe('pedido_em_corrida')

    // p3 entrou novo: enquanto estiver na cozinha, a corrida nao sai (422). Ao ficar pronto, sai junto.
    const barrado = await A('POST', `/corridas/${id}/despachar`)
    expect(barrado.status).toBe(422)
    expect(barrado.corpo.error.code).toBe('pedido_nao_pronto')
    expect((await estado(p1)).status).toBe('pronto')
    await q('update public.pedidos set status = $2::status_pedido where id = $1', [p3, 'pronto'])

    const d1 = await A('POST', `/corridas/${id}/despachar`)
    expect(d1.status, d1.body).toBe(200)
    expect(d1.corpo.status).toBe('despachada')
    const quando = d1.corpo.despachada_em
    const d2 = await A('POST', `/corridas/${id}/despachar`)
    expect(d2.corpo.despachada_em).toBe(quando)

    // Despachar moveu os pedidos preparados da corrida para saiu_entrega (maquina de estados do pedido).
    for (const p of [p1, p2, p3]) expect((await estado(p)).status).toBe('saiu_entrega')

    // Composicao travada apos despachar.
    const extra = await pedido(lojaA, { status: 'pronto' })
    expect((await A('POST', `/corridas/${id}/pedidos`, { pedido_ids: [extra] })).corpo.error.code).toBe('corrida_imutavel')
    expect((await A('POST', `/corridas/${id}/cancelar`)).corpo.error.code).toBe('corrida_ja_despachada')

    const painel = await A('GET', '/')
    expect(painel.status).toBe(200)
    const naPainel = painel.corpo.corridas.find((x: { id: string }) => x.id === id)
    expect(naPainel.paradas).toHaveLength(3)
    expect(painel.corpo.motoboys.find((m: { id: string }) => m.id === motoboyA)).toMatchObject({ corridas_abertas: 1 })
    expect(painel.corpo.pedidos_prontos.some((x: { pedido_id: string }) => x.pedido_id === extra)).toBe(true)

    const fim = await A('POST', `/corridas/${id}/concluir`)
    expect(fim.corpo.status).toBe('concluida')
    expect(fim.corpo.concluida_em).not.toBeNull()
    expect((await A('POST', `/corridas/${id}/concluir`)).status).toBe(200)
    const painel2 = await A('GET', '/')
    expect(painel2.corpo.corridas.some((x: { id: string }) => x.id === id)).toBe(false)
    // Concluir entrega os pedidos da corrida e libera o motoboy (kenji-r5-001).
    for (const p of [p1, p2, p3]) expect((await estado(p)).status).toBe('entregue')
    expect(painel2.corpo.pedidos_na_rua.some((x: { pedido_id: string }) => [p1, p2, p3].includes(x.pedido_id))).toBe(false)
    expect(painel2.corpo.motoboys.find((m: { id: string }) => m.id === motoboyA)).toMatchObject({
      corridas_abertas: 0,
    })
}, 20000)

  it('pedido fiado na rua chega ao painel com fiado=true (cida-r5-001)', async () => {
    const f = await pedido(lojaA, { status: 'saiu_entrega' })
    const n = await pedido(lojaA, { status: 'saiu_entrega', pagamento: 'pix' })
    await q('update public.pedidos set fiado_em = now(), motoboy_id = $2 where id = $1', [f, motoboyA])
    await q('update public.pedidos set motoboy_id = $2 where id = $1', [n, motoboyA])
    const naRua = (await A('GET', '/')).corpo.pedidos_na_rua as Array<{ pedido_id: string; fiado: boolean }>
    expect(naRua.find((x) => x.pedido_id === f)?.fiado).toBe(true)
    expect(naRua.find((x) => x.pedido_id === n)?.fiado).toBe(false)
  })

  it('despachar move os pedidos prontos a saiu_entrega; com pedido na cozinha recusa; idempotente', async () => {
    const pronto = await pedido(lojaA, { status: 'pronto' })
    const naCozinha = await pedido(lojaA, { status: 'em_preparo' })
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [pronto, naCozinha] })
    const id = c.corpo.id
    const barrado = await A('POST', `/corridas/${id}/despachar`)
    expect(barrado.status).toBe(422)
    expect(barrado.corpo.error.code).toBe('pedido_nao_pronto')
    expect((await estado(pronto)).status).toBe('pronto')
    await A('POST', `/corridas/${id}/pedidos/${naCozinha}/remover`)
    const d = await A('POST', `/corridas/${id}/despachar`)
    expect(d.status, d.body).toBe(200)
    expect((await estado(pronto)).status).toBe('saiu_entrega')
    expect((await estado(naCozinha)).status).toBe('em_preparo')
    expect((await A('POST', `/corridas/${id}/despachar`)).status).toBe(200)
    expect((await estado(pronto)).status).toBe('saiu_entrega')
  })

  it('saida avulsa: pronto com motoboy sai; sem motoboy 422; fora de pronto 409; retirada nao sai', async () => {
    const p = await pedido(lojaA, { status: 'pronto' })
    const sem = await A('POST', `/pedidos/${p}/sair`)
    expect(sem.status).toBe(422)
    await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA })
    const ok = await A('POST', `/pedidos/${p}/sair`)
    expect(ok.status, ok.body).toBe(200)
    expect((await estado(p)).status).toBe('saiu_entrega')
    expect((await A('POST', `/pedidos/${p}/sair`)).status).toBe(409)
    const cozinha = await pedido(lojaA, { status: 'em_preparo' })
    await A('POST', `/pedidos/${cozinha}/motoboy`, { motoboy_id: motoboyA })
    const r = await A('POST', `/pedidos/${cozinha}/sair`)
    expect(r.status).toBe(409)
    expect(r.corpo.error.code).toBe('pedido_nao_pronto')
    const ret = await pedido(lojaA, { status: 'pronto', modalidade: 'retirada' })
    expect((await A('POST', `/pedidos/${ret}/sair`)).corpo.error.code).toBe('pedido_nao_entrega')
  })

  it('retirada pronta: cliente retirou leva a entregue; entrega nao usa; fora de pronto 409', async () => {
    const ret = await pedido(lojaA, { status: 'pronto', modalidade: 'retirada' })
    // A forma é obrigatória na retirada: sem forma, sem fiado e sem pagamento, o pedido não sai de pronto.
    const sem = await A('POST', `/pedidos/${ret}/retirado`)
    expect(sem.status).toBe(422)
    expect(sem.corpo.error.code).toBe('forma_pagamento_obrigatoria')
    expect((await estado(ret)).status).toBe('pronto')
    const ok = await A('POST', `/pedidos/${ret}/retirado`, { forma_pagamento: 'pix' })
    expect(ok.status, ok.body).toBe(200)
    expect((await estado(ret)).status).toBe('entregue')
    expect((await A('POST', `/pedidos/${ret}/retirado`, { forma_pagamento: 'pix' })).status).toBe(409)
    const ent = await pedido(lojaA, { status: 'pronto' })
    expect((await A('POST', `/pedidos/${ent}/retirado`)).corpo.error.code).toBe('pedido_nao_retirada')
    const cozinha = await pedido(lojaA, { status: 'em_preparo', modalidade: 'retirada' })
    expect((await A('POST', `/pedidos/${cozinha}/retirado`)).corpo.error.code).toBe('pedido_nao_pronto')
  })

  it('painel: so pedido pronto aparece em prontos para sair; retirada pronta em retiradas_prontas; fora da area marcado', async () => {
    const pr = await pedido(lojaA, { status: 'pronto', zona: null })
    const coz = await pedido(lojaA, { status: 'em_preparo' })
    const ret = await pedido(lojaA, { status: 'pronto', modalidade: 'retirada' })
    const painel = await A('GET', '/')
    const ids = painel.corpo.pedidos_prontos.map((x: { pedido_id: string }) => x.pedido_id)
    expect(ids).toContain(pr)
    expect(ids).not.toContain(coz)
    expect(ids).not.toContain(ret)
    expect(painel.corpo.retiradas_prontas.map((x: { pedido_id: string }) => x.pedido_id)).toContain(ret)
    // Loja so com zonas de bairro: pedido sem zona e sem bairro conhecido fica fora da area.
    expect(painel.corpo.pedidos_prontos.find((x: { pedido_id: string }) => x.pedido_id === pr).fora_da_area).toBe(true)
    const dentro = await pedido(lojaA, { status: 'pronto', zona: zonaA })
    const p2 = await A('GET', '/')
    expect(p2.corpo.pedidos_prontos.find((x: { pedido_id: string }) => x.pedido_id === dentro).fora_da_area).toBe(false)
  })

  it('painel e corrida trazem pagamento, troco, canal, cliente e taxa de cada pedido', async () => {
    const cli = (await q("insert into public.clientes (loja_id, nome, telefone_hash) values ($1,'Dona Maria', encode(sha256(random()::text::bytea),'hex')) returning id", [lojaA])).id
    const p = await pedido(lojaA, { status: 'pronto', pagamento: 'dinheiro', troco: 10000, taxa: 500 })
    await poolSuper.query("update public.pedidos set cliente_id = $2, origem = 'ifood' where id = $1", [p, cli])
    const painel = await A('GET', '/')
    const card = painel.corpo.pedidos_prontos.find((x: { pedido_id: string }) => x.pedido_id === p)
    expect(card).toMatchObject({
      forma_pagamento: 'dinheiro', troco_para_centavos: 10000, taxa_entrega_centavos: 500, origem: 'ifood', cliente_nome: 'Dona Maria',
    })
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [p] })
    expect(c.corpo.paradas[0]).toMatchObject({ forma_pagamento: 'dinheiro', troco_para_centavos: 10000, origem: 'ifood' })
  })

  it('fora da area sem taxa: sair e despachar recusam ate confirmar; com taxa ou confirmado, sai', async () => {
    const p = await pedido(lojaA, { status: 'pronto', zona: null })
    await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA })
    const barrado = await A('POST', `/pedidos/${p}/sair`)
    expect(barrado.status).toBe(422)
    expect(barrado.corpo.error.code).toBe('fora_da_area_sem_taxa')
    expect((await estado(p)).status).toBe('pronto')
    expect((await A('POST', `/pedidos/${p}/sair`, { confirmar_fora_da_area: false })).status).toBe(422)
    const ok = await A('POST', `/pedidos/${p}/sair`, { confirmar_fora_da_area: true })
    expect(ok.status, ok.body).toBe(200)
    expect((await estado(p)).status).toBe('saiu_entrega')

    const comTaxa = await pedido(lojaA, { status: 'pronto', zona: null, taxa: 800 })
    await A('POST', `/pedidos/${comTaxa}/motoboy`, { motoboy_id: motoboyA })
    expect((await A('POST', `/pedidos/${comTaxa}/sair`)).status).toBe(200)

    const f = await pedido(lojaA, { status: 'pronto', zona: null })
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [f] })
    const d1 = await A('POST', `/corridas/${c.corpo.id}/despachar`)
    expect(d1.status).toBe(422)
    expect(d1.corpo.error.code).toBe('fora_da_area_sem_taxa')
    expect((await estado(f)).status).toBe('pronto')
    const d2 = await A('POST', `/corridas/${c.corpo.id}/despachar`, { confirmar_fora_da_area: true })
    expect(d2.status, d2.body).toBe(200)
    expect((await estado(f)).status).toBe('saiu_entrega')
  })

  it('fora da área: o painel sugere taxa e repasse, e sair mesmo assim grava o maior repasse da loja (tema 11)', async () => {
    const sul = (await q(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1,'Sul','bairro','Sul',900,1200) returning id`, [lojaA],
    )).id
    try {
      const p = await pedido(lojaA, { status: 'pronto', zona: null })
      const dentro = await pedido(lojaA, { status: 'pronto', zona: zonaA })
      const painel = await A('GET', '/')
      const card = (id: string) => painel.corpo.pedidos_prontos.find((x: { pedido_id: string }) => x.pedido_id === id)
      // Sem coordenada, vale a zona de maior taxa; o repasse é o maior entre as zonas da loja.
      expect(card(p).sugestao_fora_da_area).toEqual({ zona_nome: 'Sul', taxa_centavos: 900, valor_motoboy_centavos: 1200 })
      expect(card(dentro).sugestao_fora_da_area).toBeNull()

      await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA })
      const ok = await A('POST', `/pedidos/${p}/sair`, { confirmar_fora_da_area: true })
      expect(ok.status, ok.body).toBe(200)
      const gravado = async (id: string) =>
        (await q<{ v: number }>('select valor_motoboy_centavos as v from public.pedidos where id = $1', [id])).v
      expect(await gravado(p)).toBe(1200)

      // O repasse que o dono já definiu não muda.
      const editado = await pedido(lojaA, { status: 'pronto', zona: null })
      await poolSuper.query('update public.pedidos set valor_motoboy_centavos = 950 where id = $1', [editado])
      await A('POST', `/pedidos/${editado}/motoboy`, { motoboy_id: motoboyA })
      expect((await A('POST', `/pedidos/${editado}/sair`, { confirmar_fora_da_area: true })).status).toBe(200)
      expect(await gravado(editado)).toBe(950)

      // Despachar a corrida confirmando também grava o padrão.
      const f = await pedido(lojaA, { status: 'pronto', zona: null })
      const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [f] })
      const d = await A('POST', `/corridas/${c.corpo.id}/despachar`, { confirmar_fora_da_area: true })
      expect(d.status, d.body).toBe(200)
      expect(await gravado(f)).toBe(1200)
    } finally {
      await poolSuper.query('delete from public.zonas_entrega where id = $1', [sul])
    }
  })

  it('zona de raio ativa não esconde o fora da área: sair exige confirmação (Kenji, rodada 3)', async () => {
    const raio = (await q(
      `insert into public.zonas_entrega (loja_id, nome, tipo, area, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1,'Raio 4 km','raio','{"centro":{"lat":-23.55,"lng":-46.63},"metros":4000}'::jsonb,1100,700) returning id`,
      [lojaA],
    )).id
    try {
      const p = await pedido(lojaA, { status: 'pronto', zona: null })
      expect((await A('GET', '/')).corpo.pedidos_prontos.find((x: { pedido_id: string }) => x.pedido_id === p).fora_da_area).toBe(true)
      await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA })
      const barrado = await A('POST', `/pedidos/${p}/sair`)
      expect(barrado.status).toBe(422)
      expect(barrado.corpo.error.code).toBe('fora_da_area_sem_taxa')
    } finally {
      await poolSuper.query('update public.zonas_entrega set ativo = false where id = $1', [raio])
    }
  })

  it('entrega por aplicativo: sai sem motoboy, sem repasse, e aparece na rua', async () => {
    const p = await pedido(lojaA, { status: 'pronto', taxa: 800 })
    // Sem motoboy e sem marcar aplicativo, continua barrado.
    expect((await A('POST', `/pedidos/${p}/sair`)).corpo.error.code).toBe('motoboy_obrigatorio')
    const r = await A('POST', `/pedidos/${p}/sair`, { por_aplicativo: true })
    expect(r.status, r.body).toBe(200)
    expect(r.corpo).toMatchObject({ motoboy_id: null, motoboy_nome: null })
    expect(await estado(p)).toMatchObject({ status: 'saiu_entrega', motoboy_id: null })
    const naRua = (await A('GET', '/')).corpo.pedidos_na_rua.find((x: { pedido_id: string }) => x.pedido_id === p)
    expect(naRua).toMatchObject({ por_aplicativo: true, motoboy_id: null, status: 'saiu_entrega', taxa_entrega_centavos: 800 })
  })

  it('painel lista na rua o pedido avulso que saiu com motoboy, com pagamento e troco', async () => {
    const p = await pedido(lojaA, { status: 'pronto', pagamento: 'dinheiro', troco: 10000, taxa: 500 })
    await A('POST', `/pedidos/${p}/motoboy`, { motoboy_id: motoboyA })
    await A('POST', `/pedidos/${p}/sair`)
    const painel = await A('GET', '/')
    expect(painel.corpo.pedidos_prontos.map((x: { pedido_id: string }) => x.pedido_id)).not.toContain(p)
    const card = painel.corpo.pedidos_na_rua.find((x: { pedido_id: string }) => x.pedido_id === p)
    expect(card).toMatchObject({
      motoboy_id: motoboyA, motoboy_nome: 'Joao Entregador', por_aplicativo: false,
      forma_pagamento: 'dinheiro', troco_para_centavos: 10000,
    })
    // Pedido em corrida despachada não duplica na lista avulsa.
    const q2 = await pedido(lojaA, { status: 'pronto' })
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [q2] })
    await A('POST', `/corridas/${c.corpo.id}/despachar`)
    const depois = await A('GET', '/')
    expect(depois.corpo.pedidos_na_rua.map((x: { pedido_id: string }) => x.pedido_id)).not.toContain(q2)
  })

  it('concluir a corrida usa a forma já informada e exige só a que falta; fiado vale', async () => {
    const comForma = await pedido(lojaA, { status: 'pronto', pagamento: 'debito' })
    const semForma = await pedido(lojaA, { status: 'pronto' })
    const fiado = await pedido(lojaA, { status: 'pronto' })
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [comForma, semForma, fiado] })
    const id = c.corpo.id
    expect((await A('POST', `/corridas/${id}/despachar`)).status).toBe(200)

    // Sem a forma dos dois pedidos que faltam: 422 e nada muda (nem o que já tinha forma).
    const barrado = await A('POST', `/corridas/${id}/concluir`)
    expect(barrado.status).toBe(422)
    expect(barrado.corpo.error.code).toBe('forma_pagamento_obrigatoria')
    for (const p of [comForma, semForma, fiado]) expect((await estado(p)).status).toBe('saiu_entrega')

    // Só um dos dois faltantes informado: ainda barra.
    const metade = await A('POST', `/corridas/${id}/concluir`, { formas: { [semForma]: 'dinheiro' } })
    expect(metade.corpo.error.code).toBe('forma_pagamento_obrigatoria')
    expect((await estado(semForma)).status).toBe('saiu_entrega')

    const ok = await A('POST', `/corridas/${id}/concluir`, { formas: { [semForma]: 'dinheiro', [fiado]: 'fiado' } })
    expect(ok.status, ok.body).toBe(200)
    for (const p of [comForma, semForma, fiado]) expect((await estado(p)).status).toBe('entregue')
    const linhas = (await poolSuper.query(
      'select id, forma_pagamento, fiado_em is not null as fiado from public.pedidos where id = any($1)', [[comForma, semForma, fiado]],
    )).rows as Array<{ id: string; forma_pagamento: string | null; fiado: boolean }>
    const por = new Map(linhas.map((l) => [l.id, l]))
    expect(por.get(comForma)).toMatchObject({ forma_pagamento: 'debito', fiado: false })
    expect(por.get(semForma)).toMatchObject({ forma_pagamento: 'dinheiro', fiado: false })
    expect(por.get(fiado)).toMatchObject({ forma_pagamento: null, fiado: true })
  })

  it('despachar corrida vazia: 422; concluir antes de despachar: 409', async () => {
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA })
    expect((await A('POST', `/corridas/${c.corpo.id}/despachar`)).corpo.error.code).toBe('corrida_vazia')
    expect((await A('POST', `/corridas/${c.corpo.id}/concluir`)).corpo.error.code).toBe('corrida_nao_despachada')
  })

  it('cancelar libera os pedidos e o motoboy que veio da corrida; idempotente', async () => {
    const p = await pedido(lojaA)
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [p] })
    expect(await estado(p)).toMatchObject({ motoboy_id: motoboyA })
    const r = await A('POST', `/corridas/${c.corpo.id}/cancelar`)
    expect(r.status, r.body).toBe(200)
    expect(r.corpo).toMatchObject({ status: 'concluida', cancelada: true, despachada_em: null })
    expect(await estado(p)).toMatchObject({ corrida_id: null, ordem_parada: null, motoboy_id: null, motoboy_nome: null })
    expect((await A('POST', `/corridas/${c.corpo.id}/cancelar`)).status).toBe(200)
  })

  it('pedido em duas corridas: uma vence, a outra recebe 409 (concorrencia)', async () => {
    const p = await pedido(lojaA)
    const c1 = (await A('POST', '/corridas', {})).corpo.id
    const c2 = (await A('POST', '/corridas', {})).corpo.id
    const [r1, r2] = await Promise.all([
      A('POST', `/corridas/${c1}/pedidos`, { pedido_ids: [p] }),
      A('POST', `/corridas/${c2}/pedidos`, { pedido_ids: [p] }),
    ])
    expect([r1.status, r2.status].sort()).toEqual([200, 409])
    const perdedora = r1.status === 409 ? r1 : r2
    expect(perdedora.corpo.error.code).toBe('pedido_em_corrida')
  })

  it('pedido de retirada ou fora de estado nao entra em corrida (422)', async () => {
    const c = (await A('POST', '/corridas', {})).corpo.id
    const ret = await pedido(lojaA, { modalidade: 'retirada' })
    expect((await A('POST', `/corridas/${c}/pedidos`, { pedido_ids: [ret] })).corpo.error.code).toBe('pedido_nao_entrega')
    const saiu = await pedido(lojaA, { status: 'saiu_entrega' })
    expect((await A('POST', `/corridas/${c}/pedidos`, { pedido_ids: [saiu] })).corpo.error.code).toBe('pedido_nao_despachavel')
  })

  it('isolamento: corrida/pedido/motoboy de outra loja inacessiveis (404)', async () => {
    const pB = await pedido(lojaB)
    const cB = (await chamar(donoB, lojaB, 'POST', '/corridas', {})).corpo.id
    expect((await A('GET', `/corridas/${cB}`)).status).toBe(404)
    expect((await A('POST', `/corridas/${cB}/despachar`)).status).toBe(404)
    expect((await A('POST', `/pedidos/${pB}/motoboy`, { motoboy_id: motoboyA })).status).toBe(404)
    const cA = (await A('POST', '/corridas', {})).corpo.id
    expect((await A('POST', `/corridas/${cA}/pedidos`, { pedido_ids: [pB] })).status).toBe(404)
    expect((await A('POST', '/corridas', { motoboy_id: motoboyB })).status).toBe(404)
    expect((await estado(pB)).corrida_id).toBeNull()
  })

  it('atendente opera o despacho; sem login: 401', async () => {
    expect((await chamar(atendente, lojaA, 'GET', '/')).status).toBe(200)
    const r = await app.inject({ method: 'GET', url: '/v1/despacho/', headers: { 'x-loja-id': lojaA } })
    expect(r.statusCode).toBe(401)
  })

  it('whaviso_api nao tem DELETE em corridas (SEC-030)', async () => {
    await expect(poolApi.query('delete from public.corridas where false')).rejects.toThrow(/permiss(ão|ion) negada|permission denied/)
  })

  it('despachar e sair avulso dizem quando o aviso ao motoboy nao sai (sem numero, sem telefone) e nao bloqueiam', async () => {
    // Sem numero conectado e motoboy sem telefone: despacha, mas avisa o dono do motivo.
    const p1 = await pedido(lojaA, { status: 'pronto' })
    const c1 = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [p1] })
    const d1 = await A('POST', `/corridas/${c1.corpo.id}/despachar`)
    expect(d1.status, d1.body).toBe(200)
    expect(d1.corpo.aviso_motoboy_sem_envio).toBe('sem_numero')
    expect((await estado(p1)).status).toBe('saiu_entrega')

    // Despachar de novo (idempotente) nao repete o alerta.
    expect((await A('POST', `/corridas/${c1.corpo.id}/despachar`)).corpo.aviso_motoboy_sem_envio).toBeUndefined()

    // Com numero conectado, mas motoboy sem telefone: o motivo e o telefone.
    await q(
      `insert into public.numeros_whatsapp (loja_id, phone_number_id, waba_id, status) values ($1,$2,'w','conectado') returning id`,
      [lojaA, 'pn' + randomUUID().slice(0, 10)],
    )
    const p2 = await pedido(lojaA, { status: 'pronto' })
    await A('POST', `/pedidos/${p2}/motoboy`, { motoboy_id: motoboyA })
    const s2 = await A('POST', `/pedidos/${p2}/sair`)
    expect(s2.status, s2.body).toBe(200)
    expect(s2.corpo.aviso_motoboy_sem_envio).toBe('sem_telefone')

    // Com numero e telefone, o aviso entra na fila e o alerta nao aparece.
    await q('update public.pessoas set telefone_cifrado = $2 where loja_id = $1 and nome = $3 returning id',
      [lojaA, Buffer.from('cifrado-de-teste'), 'Joao Entregador'])
    const p3 = await pedido(lojaA, { status: 'pronto' })
    const c3 = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [p3] })
    const d3 = await A('POST', `/corridas/${c3.corpo.id}/despachar`)
    expect(d3.status, d3.body).toBe(200)
    expect(d3.corpo.aviso_motoboy_sem_envio).toBeUndefined()
    const n = await q<{ n: number }>(
      "select count(*)::int as n from public.envios where motoboy_id = $1 and template_chave = 'corrida.motoboy' and pedido_id = $2",
      [motoboyA, p3],
    )
    expect(n.n).toBe(1)
  })

  it('o cartão da corrida deixa o pedido cancelado de fora das paradas e do repasse (diego-r12-001)', async () => {
    const p1 = await pedido(lojaA, { zona: zonaA, status: 'pronto', pagamento: 'dinheiro' })
    const p2 = await pedido(lojaA, { zona: zonaA, status: 'pronto', pagamento: 'dinheiro' })
    const p3 = await pedido(lojaA, { zona: zonaA, status: 'pronto', pagamento: 'dinheiro' })
    const c = await A('POST', '/corridas', { motoboy_id: motoboyA, pedido_ids: [p1, p2, p3] })
    expect(c.status, c.body).toBe(201)
    expect(c.corpo.paradas).toHaveLength(3)
    await q("update public.pedidos set status = 'saiu_entrega' where corrida_id = $1 returning id", [c.corpo.id])
    await q("update public.pedidos set status = 'cancelado', problema_motivo = 'cliente desistiu' where id = $1", [p3])
    // Pedido com problema (não cancelado) continua na corrida: o motoboy ainda o carrega.
    await q("update public.pedidos set status = 'problema', problema_motivo = 'ninguém atendeu' where id = $1", [p2])
    const r = await A('GET', `/corridas/${c.corpo.id}`)
    expect(r.status, r.body).toBe(200)
    expect(r.corpo.paradas.map((x: { pedido_id: string }) => x.pedido_id).sort()).toEqual([p1, p2].sort())
    expect(r.corpo.valor_motoboy_total_centavos).toBe(r.corpo.paradas.reduce((s: number, x: { valor_motoboy_centavos: number }) => s + x.valor_motoboy_centavos, 0))
    expect(r.corpo.valor_motoboy_total_centavos).toBe(1400)
  })
})
