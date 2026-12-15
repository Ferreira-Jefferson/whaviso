// Status coerente do motoboy da conta: ocupado numa loja aparece ocupado na outra. O nome da outra
// loja so sai para quem enxerga essa loja. Outra conta nunca entra na conta (isolamento).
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

d('despacho: motoboy da conta ocupado em outra loja', () => {
  const cenario = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', gerenteA = '', donoB = ''
  let lojaA = '', lojaA2 = '', lojaB = ''
  let mA = '', mA2 = '', mB = ''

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

  async function pedido(loja: string, motoboyId: string): Promise<string> {
    return (await q(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, total_centavos, motoboy_id)
       values ($1,$2,'em_preparo','entrega',2000,2000,$3) returning id`,
      [loja, `C${randomUUID().slice(0, 8)}`, motoboyId],
    )).id
  }

  const painel = async (user: string, loja: string) => {
    const res = await app.inject({
      method: 'GET', url: '/v1/despacho/', headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
    })
    return { status: res.statusCode, corpo: res.json(), body: res.body }
  }
  const carga = (corpo: { motoboys: Array<{ id: string }> }, id: string) =>
    corpo.motoboys.find((m) => m.id === id) as unknown as {
      corridas_abertas_outras_lojas: number; pedidos_em_aberto_outras_lojas: number; ocupado_em_lojas: string[]
    }

  beforeAll(async () => {
    dono = await criarUsuario(cenario)
    gerenteA = await criarUsuario(cenario)
    donoB = await criarUsuario(cenario)
    const contaA = await criarConta(cenario, dono)
    const contaB = await criarConta(cenario, donoB)
    lojaA = await criarLoja(contaA)
    lojaA2 = await criarLoja(contaA)
    lojaB = await criarLoja(contaB)
    await criarMembro(contaA, dono, 'dono', null)
    await criarMembro(contaA, gerenteA, 'gerente', lojaA)
    await criarMembro(contaB, donoB, 'dono', null)
    mA = await motoboy(lojaA, 'Kenji')
    const grupo = (await q<{ g: string }>('select motoboy_conta_id as g from public.motoboys where id = $1', [mA])).g
    mA2 = await motoboy(lojaA2, 'Kenji', grupo)
    mB = await motoboy(lojaB, 'Kenji')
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
    await poolSuper.query('delete from public.eventos where loja_id = any($1)', [[lojaA, lojaA2, lojaB]])
    await limpar(cenario)
    await fecharPools()
  })

  it('livre nas duas lojas enquanto nenhuma tem pedido em aberto', async () => {
    const r = await painel(dono, lojaA)
    expect(r.status, r.body).toBe(200)
    expect(carga(r.corpo, mA)).toMatchObject({ pedidos_em_aberto_outras_lojas: 0, ocupado_em_lojas: [] })
  })

  it('ocupado na loja A2 aparece ocupado na loja A, com o nome da outra loja para o dono', async () => {
    await pedido(lojaA2, mA2)
    const r = await painel(dono, lojaA)
    const c = carga(r.corpo, mA)
    expect(c.pedidos_em_aberto_outras_lojas).toBe(1)
    expect(c.ocupado_em_lojas).toHaveLength(1)
  })

  it('gerente so da loja A ve que esta ocupado, mas sem o nome da loja A2', async () => {
    const r = await painel(gerenteA, lojaA)
    expect(r.status, r.body).toBe(200)
    const c = carga(r.corpo, mA)
    expect(c.pedidos_em_aberto_outras_lojas).toBe(1)
    expect(c.ocupado_em_lojas).toEqual([])
  })

  it('ISOLAMENTO: o motoboy de mesmo nome na conta B nao herda a carga da conta A', async () => {
    const r = await painel(donoB, lojaB)
    expect(carga(r.corpo, mB)).toMatchObject({ pedidos_em_aberto_outras_lojas: 0, ocupado_em_lojas: [] })
    expect(r.body).not.toContain(lojaA2)
  })
})
