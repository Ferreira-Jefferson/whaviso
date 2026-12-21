// Vários motoboys ao mesmo tempo na mesma loja (Patricia, despacho): cada corrida tem o seu motoboy,
// concluir uma libera só aquele motoboy, e o mesmo pedido nunca sai com dois.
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

d('despacho: vários motoboys ao mesmo tempo', () => {
  const cenario = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', loja = ''
  let rafael = '', teo = ''

  async function motoboy(nome: string): Promise<string> {
    const cargo = (await q("select id from public.cargos where chave = 'motoboy' and loja_id is null", [])).id
    const pessoa = (await q(
      'insert into public.pessoas (loja_id, nome, cargo_id) values ($1,$2,$3) returning id', [loja, nome, cargo],
    )).id
    return (await q(
      'insert into public.motoboys (loja_id, nome, pessoa_id) values ($1,$2,$3) returning id', [loja, nome, pessoa],
    )).id
  }

  async function pedido(): Promise<string> {
    return (await q(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, taxa_entrega_centavos, total_centavos, forma_pagamento)
       values ($1,$2,'pronto','entrega',2000,500,2500,'pix') returning id`,
      [loja, `V${randomUUID().slice(0, 8)}`],
    )).id
  }

  const chamar = async (method: 'GET' | 'POST', url: string, payload?: unknown) => {
    const res = await app.inject({
      method, url: `/v1/despacho${url}`, headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      ...(payload === undefined ? {} : { payload: payload as object }),
    })
    return { status: res.statusCode, corpo: res.json(), body: res.body }
  }

  const status = async (id: string) =>
    (await q<{ status: string; motoboy_id: string | null }>('select status, motoboy_id from public.pedidos where id = $1', [id]))

  beforeAll(async () => {
    dono = await criarUsuario(cenario)
    const conta = await criarConta(cenario, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    rafael = await motoboy('Rafael')
    teo = await motoboy('Teo')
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
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja])
    await limpar(cenario)
    await fecharPools()
  })

  it('duas corridas abertas ao mesmo tempo; concluir a do Rafael libera só o Rafael', async () => {
    const [p1, p2, p3] = [await pedido(), await pedido(), await pedido()]
    const c1 = await chamar('POST', '/corridas', { motoboy_id: rafael, pedido_ids: [p1, p2] })
    const c2 = await chamar('POST', '/corridas', { motoboy_id: teo, pedido_ids: [p3] })
    expect(c1.status, c1.body).toBe(201)
    expect(c2.status, c2.body).toBe(201)
    expect((await chamar('POST', `/corridas/${c1.corpo.id}/despachar`)).status).toBe(200)
    expect((await chamar('POST', `/corridas/${c2.corpo.id}/despachar`)).status).toBe(200)

    const painel = await chamar('GET', '/')
    const livres = (id: string) => painel.corpo.motoboys.find((m: { id: string }) => m.id === id)
    expect(livres(rafael)).toMatchObject({ corridas_abertas: 1 })
    expect(livres(teo)).toMatchObject({ corridas_abertas: 1 })
    // pedidos de corrida aparecem nas paradas de cada corrida (pedidos_na_rua é só das saídas avulsas)
    const corridas = painel.corpo.corridas as Array<{ id: string; motoboy_id: string; paradas: Array<{ pedido_id: string }> }>
    expect(corridas.find((c) => c.id === c1.corpo.id)?.paradas.map((x) => x.pedido_id).sort()).toEqual([p1, p2].sort())
    expect(corridas.find((c) => c.id === c2.corpo.id)?.paradas.map((x) => x.pedido_id)).toEqual([p3])

    expect((await chamar('POST', `/corridas/${c1.corpo.id}/concluir`)).status).toBe(200)
    const depois = await chamar('GET', '/')
    const m = (id: string) => depois.corpo.motoboys.find((x: { id: string }) => x.id === id)
    expect(m(rafael)).toMatchObject({ corridas_abertas: 0 })
    expect(m(teo)).toMatchObject({ corridas_abertas: 1 })
    expect((await status(p1)).status).toBe('entregue')
    expect((await status(p2)).status).toBe('entregue')
    // o pedido do Teo continua na rua com o Teo
    expect(await status(p3)).toMatchObject({ status: 'saiu_entrega', motoboy_id: teo })
  })

  it('o mesmo pedido não entra em duas corridas de motoboys diferentes, nem sob concorrência', async () => {
    const p = await pedido()
    const [a, b] = await Promise.all([
      chamar('POST', '/corridas', { motoboy_id: rafael, pedido_ids: [p] }),
      chamar('POST', '/corridas', { motoboy_id: teo, pedido_ids: [p] }),
    ])
    const codigos = [a.status, b.status].sort()
    expect(codigos[0]).toBe(201)
    expect(codigos[1]).toBeGreaterThanOrEqual(400)
    // so uma corrida ficou com o pedido
    const lin = await q<{ corrida_id: string | null }>('select corrida_id from public.pedidos where id = $1', [p])
    expect(lin.corrida_id).not.toBeNull()
  })

  it('saída avulsa de motoboys diferentes: cada pedido sai com o seu', async () => {
    const [pa, pb] = [await pedido(), await pedido()]
    expect((await chamar('POST', `/pedidos/${pa}/motoboy`, { motoboy_id: rafael })).status).toBe(200)
    expect((await chamar('POST', `/pedidos/${pb}/motoboy`, { motoboy_id: teo })).status).toBe(200)
    expect((await chamar('POST', `/pedidos/${pa}/sair`)).status).toBe(200)
    expect((await chamar('POST', `/pedidos/${pb}/sair`)).status).toBe(200)
    expect(await status(pa)).toMatchObject({ status: 'saiu_entrega', motoboy_id: rafael })
    expect(await status(pb)).toMatchObject({ status: 'saiu_entrega', motoboy_id: teo })
  })
})
