// Fechamento do dia: delivery, balcao, salao e fiado por forma de pagamento, e a conta do
// dinheiro esperado na gaveta (achados cida-012 e kenji-016).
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
if (!online) console.warn('[caixa/fechamento] banco inacessivel: integracao PULADA.')

const destino = new Writable({ write(_c: Buffer, _e, cb) { cb() } })

d('caixa: fechamento do dia com delivery, fiado e salao', () => {
  const cen = novoCenario()
  const lojas: string[] = []
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, loja: string

  const chamar = (metodo: 'GET' | 'POST', url: string, payload?: unknown) =>
    app.inject({
      method: metodo,
      url: `/v1/caixa${url}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })

  async function pedido(codigo: string, total: number, extra: { forma?: string; status?: string; modalidade?: string } = {}) {
    const r = await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, forma_pagamento, subtotal_centavos, total_centavos, entregue_em, problema_motivo)
       values ($1, $2, $3::status_pedido, $4::modalidade_pedido, $5, $6, $6, case when $3::status_pedido = 'entregue' then now() end, case when $3::status_pedido = 'problema' then 'teste' end) returning id`,
      [loja, codigo, extra.status ?? 'entregue', extra.modalidade ?? 'entrega', extra.forma ?? null, total],
    )
    return r.rows[0]!.id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    lojas.push(loja)
    await criarMembro(conta, dono, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('caixa-fechamento', 'info', destino),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'caixa', plugin: criarCaixaRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    for (const l of lojas) {
      await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.caixas where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pagamentos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('soma delivery por forma, balcao, salao e fiado recebido; esperado inclui dinheiro de delivery e fiado', async () => {
    const abrir = await chamar('POST', '/abrir', { saldo_inicial_centavos: 10000 })
    expect(abrir.statusCode).toBe(201)
    const caixaId = abrir.json().id as string

    await pedido('D1', 2400, { forma: 'dinheiro' })
    await pedido('D2', 3000, { forma: 'pix' })
    await pedido('D3', 1500, { forma: 'credito', modalidade: 'retirada' })
    await pedido('D4', 9900, { status: 'problema', forma: 'pix' }) // nao conta
    const fiadoId = await pedido('F1', 5000, { forma: 'dinheiro' })

    // Balcao (manual) e salao (chave de comanda).
    expect((await chamar('POST', `/${caixaId}/movimentos`, { tipo: 'venda', forma_pagamento: 'pix', valor_centavos: 800 })).statusCode).toBe(201)
    await poolSuper.query(
      `insert into public.movimentos_caixa (loja_id, caixa_id, tipo, forma_pagamento, valor_centavos, criado_por_user_id, chave_idempotencia)
       values ($1, $2, 'venda', 'dinheiro', 4400, $3, 'comanda:teste')`,
      [loja, caixaId, dono],
    )

    // Fiado: marca, aparece na lista, nao entra no recebido; depois baixa em dinheiro.
    expect((await chamar('POST', `/fiado/${fiadoId}`)).statusCode).toBe(201)
    expect((await chamar('POST', `/fiado/${fiadoId}`)).json().error.code).toBe('fiado_ja_marcado')
    const lista = (await chamar('GET', '/fiado')).json()
    expect(lista.itens).toHaveLength(1)
    expect(lista.total_centavos).toBe(5000)

    let rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.pedidos_por_forma).toEqual({ dinheiro: 2400, credito: 1500, debito: 0, pix: 3000, outro: 0 })
    expect(rel.qtd_pedidos).toBe(3)
    expect(rel.por_origem).toEqual({ balcao: 800, salao: 4400, delivery: 6900, fiado_recebido: 0 })
    expect(rel.fiado_marcado_centavos).toBe(5000)
    expect(rel.fiado_em_aberto_centavos).toBe(5000)
    // 10000 inicial + 4400 salao dinheiro + 2400 delivery dinheiro
    expect(rel.saldo_esperado_dinheiro_centavos).toBe(16800)

    expect((await chamar('POST', `/fiado/${fiadoId}/baixa`, { forma_pagamento: 'dinheiro' })).statusCode).toBe(200)
    expect((await chamar('POST', `/fiado/${fiadoId}/baixa`, { forma_pagamento: 'dinheiro' })).json().error.code).toBe('fiado_sem_divida')
    rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.fiado_recebido_por_forma.dinheiro).toBe(5000)
    expect(rel.fiado_em_aberto_centavos).toBe(0)
    expect(rel.saldo_esperado_dinheiro_centavos).toBe(21800)
    // Total recebido: 800 + 4400 + 6900 + 5000
    expect(rel.total_recebido_centavos).toBe(17100)

    // Fechar: diferenca contra o esperado novo.
    const f = await chamar('POST', `/${caixaId}/fechar`, { saldo_informado_centavos: 21000 })
    expect(f.statusCode).toBe(200)
    expect(f.json().saldo_calculado_centavos).toBe(21800)
    expect(f.json().diferenca_centavos).toBe(-800)
    // Relatorio do caixa fechado continua com os mesmos totais.
    rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.saldo_esperado_dinheiro_centavos).toBe(21800)
  })

  it('pedido ja lancado no caixa nao conta duas vezes e nao vira fiado', async () => {
    const abrir = await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })
    const caixaId = abrir.json().id as string
    const p = await pedido('L1', 2000, { forma: 'pix' })
    await chamar('POST', `/${caixaId}/movimentos`, { tipo: 'venda', forma_pagamento: 'pix', valor_centavos: 2000, pedido_id: p })
    const rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.qtd_pedidos).toBe(0)
    expect(rel.total_recebido_centavos).toBe(2000)
    expect((await chamar('POST', `/fiado/${p}`)).json().error.code).toBe('pedido_ja_pago')
    expect((await chamar('POST', '/fiado/00000000-0000-4000-8000-000000000000')).statusCode).toBe(404)
    await chamar('POST', `/${caixaId}/fechar`, { saldo_informado_centavos: 0 })
  })

  it('pedido com problema fica fora do total recebido e aparece à parte (cida-r3-005)', async () => {
    const abrir = await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })
    const caixaId = abrir.json().id as string
    await pedido('R1', 16100, { forma: 'dinheiro' })
    await pedido('R2', 2200, { forma: 'pix', status: 'problema' })
    const pagoOnline = await pedido('R3', 1000, { forma: 'pix', status: 'problema' })
    await poolSuper.query(
      `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos, pago_em) values ($1, $2, 'pago', 1000, now())`,
      [loja, pagoOnline],
    )
    const rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.total_recebido_centavos).toBe(16100)
    expect(rel.qtd_pedidos).toBe(1)
    expect(rel.pedidos_com_problema).toEqual({ qtd: 2, total_centavos: 3200, pago_online_centavos: 1000, sinal_pago_centavos: 0 })
    await chamar('POST', `/${caixaId}/fechar`, { saldo_informado_centavos: 16100 })
  })

  it('encomenda com problema e sinal já recebido: o sinal aparece à parte (patricia-r4)', async () => {
    const abrir = await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })
    const caixaId = abrir.json().id as string
    const enc = await pedido('R4', 15000, { forma: 'pix', status: 'problema' })
    await poolSuper.query('update public.pedidos set sinal_centavos = 7500 where id = $1', [enc])
    const rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.pedidos_com_problema).toEqual({ qtd: 1, total_centavos: 15000, pago_online_centavos: 0, sinal_pago_centavos: 7500 })
    await chamar('POST', `/${caixaId}/fechar`, { saldo_informado_centavos: 16100 })
  })

  it('pedido entregue com o caixa fechado entra sozinho no próximo caixa, numa linha marcada (tema 17)', async () => {
    // Entregues com o caixa fechado, depois do fechamento do teste anterior.
    await pedido('A1', 6000, { forma: 'dinheiro' })
    await pedido('A2', 9300, { forma: 'pix' })
    await pedido('A3', 900, { status: 'problema', forma: 'pix' }) // nao conta
    const abrir = await chamar('POST', '/abrir', { saldo_inicial_centavos: 10000 })
    const caixaId = abrir.json().id as string

    let rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    // Já entra na conta, sem o dono incluir à mão, e a linha marcada mostra o valor.
    expect(rel.antes_da_abertura).toEqual({
      qtd: 2, total_centavos: 15300, incluido: true, qtd_entregues: 2, total_entregues_centavos: 15300,
    })
    expect(rel.qtd_pedidos).toBe(2)
    expect(rel.por_origem.delivery).toBe(15300)
    expect(rel.saldo_esperado_dinheiro_centavos).toBe(16000)

    // Incluir de novo não muda nada.
    expect((await chamar('POST', `/${caixaId}/incluir-anteriores`)).statusCode).toBe(200)
    rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.qtd_pedidos).toBe(2)
    expect(rel.saldo_esperado_dinheiro_centavos).toBe(16000)

    const f = await chamar('POST', `/${caixaId}/fechar`, { saldo_informado_centavos: 16000 })
    expect(f.json().saldo_calculado_centavos).toBe(16000)
    expect((await chamar('POST', `/${caixaId}/incluir-anteriores`)).json().error.code).toBe('caixa_fechado')

    // Outro caixa não repete o que o anterior já contou: nenhum valor conta em dois caixas.
    const outro = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    rel = (await chamar('GET', `/${outro}/relatorio`)).json()
    expect(rel.antes_da_abertura.qtd).toBe(0)
    expect(rel.qtd_pedidos).toBe(0)
    expect(rel.total_recebido_centavos).toBe(0)
    await chamar('POST', `/${outro}/fechar`, { saldo_informado_centavos: 0 })
  })

  it('pedido entregue de dias atrás, depois do último fechamento, entra no caixa novo (tema 17)', async () => {
    const velho = await pedido('A4', 4000, { forma: 'dinheiro' })
    // Os pedidos dos testes anteriores ficam mais velhos que o último fechamento; só o `velho` é posterior.
    await poolSuper.query(
      "update public.pedidos set criado_em = now() - interval '11 days', entregue_em = now() - interval '10 days', atualizado_em = now() - interval '10 days' where loja_id = $1 and id <> $2",
      [loja, velho],
    )
    await poolSuper.query(
      "update public.pedidos set criado_em = now() - interval '4 days', entregue_em = now() - interval '3 days', atualizado_em = now() - interval '3 days' where id = $1", [velho],
    )
    await poolSuper.query(
      "update public.caixas set fechado_em = now() - interval '5 days', aberto_em = now() - interval '6 days' where loja_id = $1",
      [loja],
    )
    const id = (await chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    const rel = (await chamar('GET', `/${id}/relatorio`)).json()
    expect(rel.antes_da_abertura).toMatchObject({ qtd: 1, total_centavos: 4000, incluido: true })
    expect(rel.por_origem.delivery).toBe(4000)
    await chamar('POST', `/${id}/fechar`, { saldo_informado_centavos: 4000 })
  })
})
