// Esteira unica (kenji-dec-despacho, kenji-r6-p3-06) e entrega fora da area (cida-r6-p3-fora-area-taxa0).
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { despachoRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

async function q<T = { id: string }>(sql: string, params: unknown[]): Promise<T> {
  return (await poolSuper.query(sql, params)).rows[0] as T
}

d('despacho: esteira unica e fora da area', () => {
  const cenario = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', atendenteA = '', donoB = ''
  let lojaA = '', lojaB = '', lojaOutra = ''
  let mA = '', mB = '', mSoA = ''

  async function motoboy(loja: string, nome: string, grupo?: string): Promise<string> {
    const cargo = (await q("select id from public.cargos where chave = 'motoboy' and loja_id is null", [])).id
    const pessoa = (await q(
      'insert into public.pessoas (loja_id, nome, cargo_id) values ($1,$2,$3) returning id', [loja, nome, cargo],
    )).id
    const id = (await q(
      'insert into public.motoboys (loja_id, nome, pessoa_id) values ($1,$2,$3) returning id', [loja, nome, pessoa],
    )).id
    if (grupo) await poolSuper.query('update public.motoboys set motoboy_conta_id = $1 where id = $2', [grupo, id])
    return id
  }

  async function pedido(loja: string, status = 'pronto', extra: { zona?: string | null; taxa?: number } = {}): Promise<string> {
    const taxa = extra.taxa ?? 0
    const id = (await q(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, taxa_entrega_centavos, total_centavos, zona_id, forma_pagamento)
       values ($1,$2,$3,'entrega',2000,$4,$5,$6,'pix') returning id`,
      [loja, `E${randomUUID().slice(0, 8)}`, status, taxa, 2000 + taxa, extra.zona ?? null],
    )).id
    return id
  }

  const chamar = async (user: string, loja: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) => {
    const res = await app.inject({
      method, url: `/v1/despacho${url}`, headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      ...(payload === undefined ? {} : { payload: payload as object }),
    })
    return { status: res.statusCode, corpo: res.json(), body: res.body }
  }

  beforeAll(async () => {
    dono = await criarUsuario(cenario)
    atendenteA = await criarUsuario(cenario)
    donoB = await criarUsuario(cenario)
    const contaA = await criarConta(cenario, dono)
    const contaB = await criarConta(cenario, donoB)
    lojaA = await criarLoja(contaA)
    lojaB = await criarLoja(contaA)
    lojaOutra = await criarLoja(contaB)
    await criarMembro(contaA, dono, 'dono', null)
    await criarMembro(contaA, atendenteA, 'atendente', lojaA)
    await criarMembro(contaB, donoB, 'dono', null)
    mA = await motoboy(lojaA, 'Kenji')
    const grupo = (await q<{ g: string }>('select motoboy_conta_id as g from public.motoboys where id = $1', [mA])).g
    mB = await motoboy(lojaB, 'Kenji', grupo)
    mSoA = await motoboy(lojaA, 'Soloja')
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'despacho', plugin: despachoRoutes }],
    })
    await app.ready()
  })

  afterAll(async () => {
    if (app) await app.close()
    await poolSuper.query('delete from public.eventos where loja_id = any($1)', [[lojaA, lojaB, lojaOutra]])
    await limpar(cenario)
    await fecharPools()
  })

  it('regressao cida-r1-p3-prontos: so pedido pronto de entrega aparece em prontos para sair', async () => {
    const novo = await pedido(lojaA, 'novo')
    const pronto = await pedido(lojaA, 'pronto')
    const r = await chamar(dono, lojaA, 'GET', '/')
    expect(r.status, r.body).toBe(200)
    const ids = (r.corpo.pedidos_prontos as Array<{ pedido_id: string }>).map((p) => p.pedido_id)
    expect(ids).toContain(pronto)
    expect(ids).not.toContain(novo)
  })

  it('modo padrao e por loja: o painel nao mostra pedido da outra loja', async () => {
    const pb = await pedido(lojaB)
    const r = await chamar(dono, lojaA, 'GET', '/')
    expect(r.corpo.modo).toBe('por_loja')
    expect((r.corpo.pedidos_prontos as Array<{ pedido_id: string }>).map((p) => p.pedido_id)).not.toContain(pb)
  })

  it('so quem gerencia lojas muda o modo (atendente recebe 403)', async () => {
    const r = await chamar(atendenteA, lojaA, 'PUT', '/modo', { modo: 'esteira_unica' })
    expect(r.status).toBe(403)
  })

  it('o dono liga a esteira unica e o painel junta as lojas, com o nome da loja em cada cartao', async () => {
    const r1 = await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'esteira_unica' })
    expect(r1.status, r1.body).toBe(200)
    const r = await chamar(dono, lojaA, 'GET', '/')
    expect(r.corpo.modo).toBe('esteira_unica')
    expect(r.corpo.lojas).toHaveLength(2)
    const prontos = r.corpo.pedidos_prontos as Array<{ loja_id: string; loja_nome: string }>
    expect(new Set(prontos.map((p) => p.loja_id))).toEqual(new Set([lojaA, lojaB]))
    expect(prontos.every((p) => p.loja_nome.length > 0)).toBe(true)
  })

  it('kenji-dec-despacho: na esteira a lista traz os motoboys de todas as lojas, sem repetir quem atende duas', async () => {
    const mSoB = await motoboy(lojaB, 'SoDaB')
    await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'esteira_unica' })
    const r = await chamar(dono, lojaA, 'GET', '/')
    const lista = r.corpo.motoboys as Array<{ id: string; nome: string; lojas_atendidas_ids: string[] }>
    const porNome = (n: string) => lista.filter((m) => m.nome === n)
    expect(porNome('Kenji')).toHaveLength(1)
    expect(new Set(porNome('Kenji')[0]!.lojas_atendidas_ids)).toEqual(new Set([lojaA, lojaB]))
    expect(porNome('Soloja')[0]!.lojas_atendidas_ids).toEqual([lojaA])
    expect(porNome('SoDaB')[0]!.lojas_atendidas_ids).toEqual([lojaB])
    expect(lista.map((m) => m.id)).toContain(mSoB)
    // por loja, só os da loja ativa
    await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'por_loja' })
    const p = await chamar(dono, lojaA, 'GET', '/')
    expect((p.corpo.motoboys as Array<{ nome: string }>).map((m) => m.nome).sort()).toEqual(['Kenji', 'Soloja'])
    await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'esteira_unica' })
  })

  it('kenji-r6-p3-06: saida unica com pedidos de duas lojas para o mesmo motoboy; acerto fica por loja', async () => {
    const pa = await pedido(lojaA)
    const pb = await pedido(lojaB)
    const c = await chamar(dono, lojaA, 'POST', '/corridas', { motoboy_id: mA, pedido_ids: [pa, pb] })
    expect(c.status, c.body).toBe(201)
    const paradas = c.corpo.paradas as Array<{ pedido_id: string; loja_id: string }>
    expect(new Set(paradas.map((p) => p.loja_id))).toEqual(new Set([lojaA, lojaB]))
    const dp = await chamar(dono, lojaA, 'POST', `/corridas/${c.corpo.id}/despachar`)
    expect(dp.status, dp.body).toBe(200)
    const linhas = (await poolSuper.query(
      'select id, loja_id, motoboy_id, status from public.pedidos where id = any($1)', [[pa, pb]],
    )).rows as Array<{ id: string; loja_id: string; motoboy_id: string; status: string }>
    // cada pedido leva a linha do motoboy na loja DELE: o acerto continua certo por loja.
    expect(linhas.find((l) => l.id === pa)).toMatchObject({ motoboy_id: mA, status: 'saiu_entrega' })
    expect(linhas.find((l) => l.id === pb)).toMatchObject({ motoboy_id: mB, status: 'saiu_entrega' })
    // com corrida mista aberta, nao volta para uma fila por loja
    const volta = await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'por_loja' })
    expect(volta.status).toBe(409)
    expect(volta.corpo.error.code).toBe('corrida_mista_aberta')
    const fim = await chamar(dono, lojaA, 'POST', `/corridas/${c.corpo.id}/concluir`)
    expect(fim.status, fim.body).toBe(200)
    const ok = await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'por_loja' })
    expect(ok.status, ok.body).toBe(200)
  })

  it('motoboy que nao atende a outra loja recebe 422 ao entrar em corrida mista', async () => {
    await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'esteira_unica' })
    const pb = await pedido(lojaB)
    const c = await chamar(dono, lojaA, 'POST', '/corridas', { motoboy_id: mSoA, pedido_ids: [pb] })
    expect(c.status).toBe(422)
    expect(c.corpo.error.code).toBe('motoboy_nao_atende_loja')
    await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'por_loja' })
  })

  it('por loja, pedido de outra loja continua invisivel (404) e outra conta nunca entra', async () => {
    const pb = await pedido(lojaB)
    const r = await chamar(dono, lojaA, 'POST', '/corridas', { motoboy_id: mA, pedido_ids: [pb] })
    expect(r.status).toBe(404)
    const po = await pedido(lojaOutra)
    await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'esteira_unica' })
    const r2 = await chamar(dono, lojaA, 'POST', '/corridas', { motoboy_id: mA, pedido_ids: [po] })
    expect(r2.status).toBe(404)
    await chamar(dono, lojaA, 'PUT', '/modo', { modo: 'por_loja' })
  })

  it('cida-r6-p3-fora-area-taxa0: o dono define taxa e valor do motoboy; o total e o acerto acompanham', async () => {
    const p = await pedido(lojaA, 'pronto')
    const painel = await chamar(dono, lojaA, 'GET', '/')
    const card = (painel.corpo.pedidos_prontos as Array<{ pedido_id: string; valor_motoboy_centavos: number }>)
      .find((x) => x.pedido_id === p)
    expect(card?.valor_motoboy_centavos).toBe(0)
    const r = await chamar(dono, lojaA, 'PUT', `/pedidos/${p}/entrega`, { taxa_entrega_centavos: 800, valor_motoboy_centavos: 500 })
    expect(r.status, r.body).toBe(200)
    expect(r.corpo).toMatchObject({ taxa_entrega_centavos: 800, valor_motoboy_centavos: 500, total_centavos: 2800 })
    const depois = await chamar(dono, lojaA, 'GET', '/')
    const card2 = (depois.corpo.pedidos_prontos as Array<{ pedido_id: string; valor_motoboy_centavos: number }>)
      .find((x) => x.pedido_id === p)
    expect(card2?.valor_motoboy_centavos).toBe(500)
    const lin = await q<{ total_centavos: number; taxa_entrega_centavos: number }>(
      'select total_centavos, taxa_entrega_centavos from public.pedidos where id = $1', [p],
    )
    expect(lin).toMatchObject({ total_centavos: 2800, taxa_entrega_centavos: 800 })
  })

  it('ajuste recusa valor negativo, pedido que ja saiu e pedido de outra conta', async () => {
    const p = await pedido(lojaA, 'pronto')
    const neg = await chamar(dono, lojaA, 'PUT', `/pedidos/${p}/entrega`, { taxa_entrega_centavos: -1, valor_motoboy_centavos: 0 })
    expect(neg.status).toBe(400)
    await poolSuper.query("update public.pedidos set status = 'saiu_entrega' where id = $1", [p])
    const saiu = await chamar(dono, lojaA, 'PUT', `/pedidos/${p}/entrega`, { taxa_entrega_centavos: 100, valor_motoboy_centavos: 100 })
    expect(saiu.status).toBe(409)
    const po = await pedido(lojaOutra, 'pronto')
    const alheio = await chamar(dono, lojaA, 'PUT', `/pedidos/${po}/entrega`, { taxa_entrega_centavos: 100, valor_motoboy_centavos: 100 })
    expect(alheio.status).toBe(404)
  })
})
