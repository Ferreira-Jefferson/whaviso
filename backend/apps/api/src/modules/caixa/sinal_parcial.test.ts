// Encomenda com sinal Pix de parte do total: o caixa recebe o sinal uma vez (na data do Pix) e o restante
// na entrega, e a soma dá o total do pedido, nunca mais.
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
if (!online) console.warn('[caixa/sinal_parcial] banco inacessivel: integracao PULADA.')
const destino = new Writable({ write(_c: Buffer, _e, cb) { cb() } })

d('caixa: sinal Pix parcial e restante na entrega', () => {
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
                                   agendado_para, sinal_centavos, entregue_em)
       values ($1, $2, $3::status_pedido, 'retirada', $4, $5, $5, now() + interval '2 days', 0,
               case when $3::status_pedido = 'entregue' then now() end) returning id`,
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
      logger: criarLogger('caixa-sinal-parcial', 'info', destino), verificador: verificadorFake,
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

  it('sinal Pix entra como Pix; o restante entra na entrega na forma do pedido; a soma é o total', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('SP1', 20000, 'dinheiro')
    await pagarPix(enc, 5000)

    let rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.pix).toBe(5000)
    expect(rel.pedidos_por_forma.dinheiro).toBe(0)
    expect(rel.total_recebido_centavos).toBe(5000)
    expect(rel.qtd_pedidos).toBe(1)

    await poolSuper.query(`update public.pedidos set status = 'entregue', entregue_em = now() where id = $1`, [enc])
    rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.pix).toBe(5000)
    expect(rel.pedidos_por_forma.dinheiro).toBe(15000)
    expect(rel.total_recebido_centavos).toBe(20000)
    expect(rel.qtd_pedidos).toBe(1) // o pedido conta uma vez, não duas
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 15000 })
  })

  it('pedido todo pago por Pix e depois entregue não soma de novo', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('SP2', 12000, 'pix', 'entregue')
    await pagarPix(enc, 6000)
    await pagarPix(enc, 6000)
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.total_recebido_centavos).toBe(12000)
    expect(rel.pedidos_por_forma.pix).toBe(12000)
    expect(rel.qtd_pedidos).toBe(1)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 0 })
  })

  it('entregue sem nenhum Pix entra pelo total, na forma do pedido', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    await encomenda('SP3', 9000, 'credito', 'entregue')
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.credito).toBe(9000)
    expect(rel.total_recebido_centavos).toBe(9000)
    expect(rel.qtd_pedidos).toBe(1)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 0 })
  })
})
