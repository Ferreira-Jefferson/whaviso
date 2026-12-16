// Verificação da fase 1 (patricia): onde a encomenda com Pix simulado entra no caixa.
// O pedido entra UMA vez, na loja certa, e o sinal não soma de novo.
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
if (!online) console.warn('[caixa/sinal_pix] banco inacessivel: integracao PULADA.')
const destino = new Writable({ write(_c: Buffer, _e, cb) { cb() } })

d('caixa: encomenda com sinal pago por Pix simulado', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, lojaA: string, lojaB: string

  const chamar = (loja: string, metodo: 'GET' | 'POST', url: string, payload?: unknown) =>
    app.inject({
      method: metodo, url: `/v1/caixa${url}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })

  async function encomenda(loja: string, codigo: string, total: number, sinal: number, status: string) {
    const r = await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, forma_pagamento, subtotal_centavos, total_centavos,
                                   agendado_para, sinal_centavos, entregue_em)
       values ($1, $2, $3::status_pedido, 'entrega', 'pix', $4, $4, now() + interval '2 days', $5,
               case when $3::status_pedido = 'entregue' then now() end) returning id`,
      [loja, codigo, status, total, sinal],
    )
    return r.rows[0]!.id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    lojaA = await criarLoja(conta)
    lojaB = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi,
      logger: criarLogger('caixa-sinal', 'info', destino), verificador: verificadorFake,
      modulos: [{ prefixo: 'caixa', plugin: criarCaixaRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    for (const l of [lojaA, lojaB]) {
      await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.caixas where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pagamentos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('Pix pago (simulado) da encomenda entra no caixa da loja dela como Pix, uma vez só', async () => {
    const caixaA = (await chamar(lojaA, 'POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const caixaB = (await chamar(lojaB, 'POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda(lojaA, 'EN1', 15000, 7500, 'novo')
    await poolSuper.query(
      `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos, pago_em) values ($1, $2, 'pago', 15000, now())`,
      [lojaA, enc],
    )
    const a = (await chamar(lojaA, 'GET', `/${caixaA}/relatorio`)).json()
    expect(a.pedidos_por_forma.pix).toBe(15000)
    expect(a.qtd_pedidos).toBe(1)
    expect(a.total_recebido_centavos).toBe(15000)

    // Entregar depois não soma de novo.
    await poolSuper.query(`update public.pedidos set status = 'entregue', entregue_em = now() where id = $1`, [enc])
    const a2 = (await chamar(lojaA, 'GET', `/${caixaA}/relatorio`)).json()
    expect(a2.total_recebido_centavos).toBe(15000)
    expect(a2.qtd_pedidos).toBe(1)

    // A outra loja da mesma conta não vê esse dinheiro.
    const b = (await chamar(lojaB, 'GET', `/${caixaB}/relatorio`)).json()
    expect(b.total_recebido_centavos).toBe(0)
    expect(b.qtd_pedidos).toBe(0)
    await chamar(lojaA, 'POST', `/${caixaA}/fechar`, { saldo_informado_centavos: 0 })
    await chamar(lojaB, 'POST', `/${caixaB}/fechar`, { saldo_informado_centavos: 0 })
  })

  it('encomenda só com sinal registrado e ainda não entregue não entra no caixa; entregue, entra uma vez só pelo total', async () => {
    const caixa = (await chamar(lojaA, 'POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const enc = await encomenda(lojaA, 'EN2', 20000, 10000, 'novo')
    let rel = (await chamar(lojaA, 'GET', `/${caixa}/relatorio`)).json()
    expect(rel.total_recebido_centavos).toBe(0)

    await poolSuper.query(`update public.pedidos set status = 'entregue', entregue_em = now() where id = $1`, [enc])
    rel = (await chamar(lojaA, 'GET', `/${caixa}/relatorio`)).json()
    expect(rel.total_recebido_centavos).toBe(20000) // total, sem somar o sinal de novo
    expect(rel.pedidos_por_forma.pix).toBe(20000)
    await chamar(lojaA, 'POST', `/${caixa}/fechar`, { saldo_informado_centavos: 0 })
  })
})
