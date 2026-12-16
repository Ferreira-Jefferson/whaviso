// Patrícia (L9B): o sinal registrado à mão entra no caixa no dia e na forma em que foi recebido (dinheiro,
// Pix, cartão), e só o restante entra na entrega. O total do pedido conta uma vez.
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
if (!online) console.warn('[caixa/sinal_forma] banco inacessivel: integracao PULADA.')
const destino = new Writable({ write(_c: Buffer, _e, cb) { cb() } })

d('caixa: forma e data do sinal registrado à mão', () => {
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
  const registrarSinal = (pedido: string, valor: number, forma: string, diasAtras = 0) =>
    poolSuper.query(
      `update public.pedidos set sinal_centavos = $2, sinal_forma = $3, sinal_em = now() - ($4 || ' days')::interval where id = $1`,
      [pedido, valor, forma, String(diasAtras)],
    )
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
      logger: criarLogger('caixa-sinal-forma', 'info', destino), verificador: verificadorFake,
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

  it('sinal em dinheiro entra na gaveta no dia do sinal; na entrega entra só o restante, na forma do pedido', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('SF1', 20000, 'credito')
    await registrarSinal(enc, 8000, 'dinheiro')

    let rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.dinheiro).toBe(8000)
    expect(rel.pedidos_por_forma.credito).toBe(0)
    expect(rel.total_recebido_centavos).toBe(8000)
    expect(rel.qtd_pedidos).toBe(1)

    await poolSuper.query(`update public.pedidos set status = 'entregue', entregue_em = now() where id = $1`, [enc])
    rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.dinheiro).toBe(8000)
    expect(rel.pedidos_por_forma.credito).toBe(12000)
    expect(rel.total_recebido_centavos).toBe(20000)
    expect(rel.qtd_pedidos).toBe(1)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 8000 })
  })

  it('sinal registrado em outro dia não entra no turno de hoje; só o restante entra na entrega', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('SF2', 10000, 'dinheiro', 'entregue')
    await registrarSinal(enc, 4000, 'pix', 3)
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.pix).toBe(0)
    expect(rel.pedidos_por_forma.dinheiro).toBe(6000)
    expect(rel.total_recebido_centavos).toBe(6000)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 6000 })
  })

  it('sinal em dinheiro mais Pix parcial: cada parte na sua forma e a soma é o total', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('SF3', 10000, 'debito', 'entregue')
    // Sinal total de 5000: 2000 em dinheiro à mão e 3000 por Pix online (o Pix também soma no sinal).
    await pagarPix(enc, 3000)
    await registrarSinal(enc, 5000, 'dinheiro')
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.pix).toBe(3000)
    expect(rel.pedidos_por_forma.dinheiro).toBe(2000)
    expect(rel.pedidos_por_forma.debito).toBe(5000)
    expect(rel.total_recebido_centavos).toBe(10000)
    expect(rel.qtd_pedidos).toBe(1)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 2000 })
  })

  it('encomenda com problema, sinal em dinheiro e Pix parcial: o sinal em dinheiro aparece à parte, sem sair a menos', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('SF4', 10000, 'pix', 'problema')
    await pagarPix(enc, 3000)
    await registrarSinal(enc, 5000, 'dinheiro')
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_com_problema.qtd).toBe(1)
    expect(rel.pedidos_com_problema.sinal_pago_centavos).toBe(2000)
    expect(rel.total_recebido_centavos).toBe(0)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 0 })
  })

  it('sinal antigo sem forma segue como antes: tudo entra na entrega', async () => {
    const caixa = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda('SF5', 7000, 'dinheiro', 'entregue')
    await poolSuper.query('update public.pedidos set sinal_centavos = 2000 where id = $1', [enc])
    const rel = (await chamar('GET', `/${caixa}/relatorio`)).json()
    expect(rel.pedidos_por_forma.dinheiro).toBe(7000)
    expect(rel.total_recebido_centavos).toBe(7000)
    await chamar('POST', `/${caixa}/fechar`, { saldo_informado_centavos: 7000 })
  })
})
