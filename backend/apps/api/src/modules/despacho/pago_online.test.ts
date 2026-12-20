// Despacho: o pedido pronto diz se o Pix já foi pago (cida r14, P3).
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { despachoRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('despacho: Pix pago no pedido pronto', () => {
  const cenario = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', loja = ''

  const pedido = async (): Promise<string> =>
    (await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, forma_pagamento, subtotal_centavos, total_centavos)
       values ($1, $2, 'pronto', 'entrega', 'pix', 2000, 2000) returning id`,
      [loja, `P${randomUUID().slice(0, 8)}`],
    )).rows[0]!.id

  beforeAll(async () => {
    dono = await criarUsuario(cenario)
    const conta = await criarConta(cenario, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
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
    await poolSuper.query('delete from public.pagamentos where loja_id = $1', [loja])
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja])
    await limpar(cenario)
    await fecharPools()
  })

  it('pago_online é true só com pagamento confirmado', async () => {
    const aberto = await pedido()
    const pago = await pedido()
    await poolSuper.query(
      `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos) values ($1, $2, 'pendente', 2000)`, [loja, aberto],
    )
    await poolSuper.query(
      `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos, pago_em) values ($1, $2, 'pago', 2000, now())`, [loja, pago],
    )
    const res = await app.inject({
      method: 'GET', url: '/v1/despacho/', headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
    })
    expect(res.statusCode).toBe(200)
    const prontos = res.json().pedidos_prontos as Array<{ pedido_id: string; pago_online: boolean }>
    expect(prontos.find((p) => p.pedido_id === aberto)?.pago_online).toBe(false)
    expect(prontos.find((p) => p.pedido_id === pago)?.pago_online).toBe(true)
  })
})
