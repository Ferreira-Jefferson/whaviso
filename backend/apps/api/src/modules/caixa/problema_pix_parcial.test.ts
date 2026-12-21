// Patrícia (L10A): pedido com problema e Pix parcial mostra só o Pix pago em "pago online", não o total do pedido.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { Writable } from 'node:stream'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { criarLogger } from '@whaviso/shared/logger'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarCaixaRoutes } from './routes'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})
const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[caixa/problema_pix_parcial] banco inacessivel: integracao PULADA.')
const destino = new Writable({ write(_c: Buffer, _e, cb) { cb() } })

d('caixa: problema com Pix parcial', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, loja: string

  const chamar = (metodo: 'GET' | 'POST', url: string, payload?: unknown) =>
    app.inject({
      method: metodo, url: `/v1/caixa${url}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })

  async function encomenda(codigo: string, total: number, forma: string, status = 'novo') {
    const r = await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, forma_pagamento, subtotal_centavos, total_centavos,
                                   agendado_para, sinal_centavos, entregue_em, problema_motivo)
       values ($1, $2, $3::status_pedido, 'retirada', $4, $5, $5, now() + interval '2 days', 0,
               case when $3::status_pedido = 'entregue' then now() end,
               case when $3::status_pedido = 'problema' then 'teste' end) returning id`,
      [loja, codigo, status, forma, total],
    )
    return r.rows[0]!.id
  }
  const pagarPix = (pedido: string, valor: number) =>
    poolSuper.query(
      `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos, pago_em) values ($1, $2, 'pago', $3, now())`,
      [loja, pedido, valor],
    )

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi,
      logger: criarLogger('caixa-problema-parcial', 'info', destino), verificador: verificadorFake,
      modulos: [{ prefixo: 'caixa', plugin: criarCaixaRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.caixas where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.pagamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.pedidos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('pedido com problema e Pix parcial: pago online é o Pix recebido, não o total', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('PP1', 10000, 'pix', 'problema')
    await pagarPix(enc, 3000)
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_com_problema.qtd).toBe(1)
    expect(rel.pedidos_com_problema.total_centavos).toBe(10000)
    expect(rel.pedidos_com_problema.pago_online_centavos).toBe(3000)
    expect(rel.total_recebido_centavos).toBe(0)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 0 })
  })

  it('sinal de R$ 110 em dinheiro mais Pix parcial: o aviso soma cada parte uma vez', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('PP2', 30000, 'pix', 'problema')
    await pagarPix(enc, 350)
    await poolSuper.query(
      `update public.pedidos set sinal_centavos = 11000, sinal_forma = 'dinheiro', sinal_em = now() where id = $1`, [enc])
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_com_problema.pago_online_centavos).toBe(350)
    expect(rel.pedidos_com_problema.sinal_pago_centavos).toBe(10650)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 0 })
  })

  it('pedido cancelado fica em pedidos_cancelados, fora de pedidos_com_problema', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('PP3', 8000, 'pix', 'problema')
    await pagarPix(enc, 2000)
    await poolSuper.query(`update public.pedidos set status = 'cancelado' where id = $1`, [enc])
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_com_problema.qtd).toBe(0)
    expect(rel.pedidos_cancelados.qtd).toBe(1)
    expect(rel.pedidos_cancelados.total_centavos).toBe(8000)
    expect(rel.pedidos_cancelados.pago_online_centavos).toBe(2000)
    expect(rel.a_devolver).toEqual({ qtd: 1, total_centavos: 2000 })
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 0 })
  })
})
