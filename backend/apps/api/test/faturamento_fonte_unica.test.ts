// Integração: o faturamento tem uma fonte só (função faturamento_periodo do banco). O Dashboard, os
// Relatórios (ponte até o caixa) e os Mais vendidos dão o mesmo número para o mesmo período (cida-r21-002).
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi,
  poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { dashboardRoutes } from '../src/modules/dashboard'
import { relatoriosRoutes } from '../src/modules/relatorios'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('faturamento com fonte única', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, loja: string
  let seq = 0
  const PERIODO = 'de=2026-03-10&ate=2026-03-10'

  const get = (url: string) =>
    app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja } })

  async function pedido(o: {
    status: string; subtotal: number; taxa?: number; criado: string; fiado?: boolean; sinal?: number
  }): Promise<string> {
    const id = randomUUID()
    const taxa = o.taxa ?? 0
    await poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, origem, subtotal_centavos, taxa_entrega_centavos,
         total_centavos, criado_em, entregue_em, problema_motivo, fiado_em, sinal_centavos, sinal_forma, sinal_em)
       values ($1, $2, $3, $4, 'whatsapp', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [id, loja, `F${++seq}`, o.status, o.subtotal, taxa, o.subtotal + taxa, o.criado,
       o.status === 'entregue' ? o.criado : null, o.status === 'problema' ? 'teste' : null,
       o.fiado ? o.criado : null, o.sinal ?? 0, o.sinal ? 'pix' : null, o.sinal ? o.criado : null])
    return id
  }
  const item = (pedidoId: string, nome: string, qtd: number, total: number) =>
    poolSuper.query(
      `insert into public.itens_pedido (pedido_id, loja_id, nome_snapshot, preco_unitario_centavos, quantidade, total_centavos)
       values ($1, $2, $3, $4, $5, $6)`,
      [pedidoId, loja, nome, Math.round(total / qtd), qtd, total])

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)

    // Dia 10/03 (SP). Entregue com itens, com taxa de entrega.
    const p1 = await pedido({ status: 'entregue', subtotal: 5000, taxa: 500, criado: '2026-03-10T15:00:00Z' })
    await item(p1, 'Burger', 2, 5000)
    // Entregue SEM linhas de item (o caso da Cida): entra no faturamento pelo subtotal.
    await pedido({ status: 'entregue', subtotal: 2600, criado: '2026-03-10T16:00:00Z' })
    // Entregue no fiado: conta como venda e fica de fora do caixa até a baixa.
    const pf = await pedido({ status: 'entregue', subtotal: 1500, criado: '2026-03-10T17:00:00Z', fiado: true })
    await item(pf, 'Suco', 1, 1500)
    // Fora do faturamento: em andamento com sinal, cancelado com sinal, entregue em outro dia.
    await pedido({ status: 'novo', subtotal: 3000, criado: '2026-03-10T18:00:00Z', sinal: 1000 })
    await pedido({ status: 'cancelado', subtotal: 2000, criado: '2026-03-10T19:00:00Z', sinal: 800 })
    await pedido({ status: 'entregue', subtotal: 9999, criado: '2026-03-12T15:00:00Z' })
    // Salão: comanda fechada de 4000 com um item.
    const mesa = (await poolSuper.query(
      `insert into public.mesas (loja_id, nome) values ($1, 'Mesa 1') returning id`, [loja])).rows[0].id as string
    const comanda = (await poolSuper.query(
      `insert into public.comandas (loja_id, mesa_id, status, aberta_por_user_id, aberta_em, fechada_em, total_centavos)
       values ($1, $2, 'fechada', $3, '2026-03-10T20:00:00Z', '2026-03-10T21:00:00Z', 4000) returning id`,
      [loja, mesa, dono])).rows[0].id as string
    const cat = (await poolSuper.query(
      `insert into public.categorias (loja_id, nome) values ($1, 'Lanches') returning id`, [loja])).rows[0].id as string
    const burger = (await poolSuper.query(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1, $2, 'Burger', 2000) returning id`,
      [loja, cat])).rows[0].id as string
    await poolSuper.query(
      `insert into public.comanda_itens (loja_id, comanda_id, item_id, nome_item, quantidade, preco_unitario_centavos)
       values ($1, $2, $3, 'Burger', 2, 2000)`, [loja, comanda, burger])
    // Fiado recebido no dia (baixa de uma venda antiga) e venda lançada direto no caixa.
    const antigo = await pedido({ status: 'entregue', subtotal: 700, criado: '2026-02-01T15:00:00Z', fiado: true })
    await poolSuper.query(
      `update public.pedidos set fiado_baixa_em = '2026-03-10T14:00:00Z', fiado_baixa_forma = 'dinheiro' where id = $1`, [antigo])
    const caixa = (await poolSuper.query(
      `insert into public.caixas (loja_id, aberto_por_user_id) values ($1, $2) returning id`, [loja, dono])).rows[0].id as string
    await poolSuper.query(
      `insert into public.movimentos_caixa (loja_id, caixa_id, tipo, forma_pagamento, valor_centavos, criado_por_user_id, criado_em)
       values ($1, $2, 'venda', 'dinheiro', 1200, $3, '2026-03-10T13:00:00Z')`, [loja, caixa, dono])

    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('faturamento-fonte-unica-teste', 'silent'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'dashboard', plugin: dashboardRoutes },
        { prefixo: 'relatorios', plugin: relatoriosRoutes },
      ],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.caixas where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.comanda_itens where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.comandas where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.mesas where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('Dashboard e Relatórios dão o mesmo faturamento, e a taxa fica numa linha à parte', async () => {
    const dash = (await get(`/v1/dashboard/resumo?${PERIODO}`)).json()
    const rel = (await get(`/v1/relatorios/faturamento?${PERIODO}`)).json()
    // Produtos: 5000 + 2600 + 1500 de pedidos + 4000 do salão. A taxa de 500 não entra.
    expect(rel.faturamento_centavos).toBe(13100)
    expect(dash.faturamento_realizado_centavos).toBe(rel.faturamento_centavos)
    expect(dash.faturamento_salao_centavos).toBe(rel.produtos_salao_centavos)
    expect(dash.taxa_entrega_centavos).toBe(500)
    expect(rel.taxa_entrega_centavos).toBe(500)
    expect(dash.faturamento_total_centavos).toBe(13600)
    expect(rel.total_vendido_centavos).toBe(13600)
  })

  it('as séries por dia e por hora do Dashboard fecham com o mesmo faturamento', async () => {
    const dia = (await get(`/v1/dashboard/serie-diaria?${PERIODO}`)).json()
    const hora = (await get(`/v1/dashboard/por-hora?${PERIODO}`)).json()
    const soma = (l: { faturamento_centavos: number }[]) => l.reduce((s, x) => s + x.faturamento_centavos, 0)
    expect(soma(dia.dias)).toBe(13100)
    expect(soma(hora.horas)).toBe(13100)
  })

  it('Mais vendidos usa a mesma base de vendas: só entregues do período e comandas fechadas', async () => {
    const j = (await get(`/v1/dashboard/top-itens?${PERIODO}`)).json()
    const por = Object.fromEntries(j.itens.map((i: { nome: string }) => [i.nome, i]))
    // Burger: 2 do pedido (5000) + 2 da comanda (4000). O pedido sem itens não tem linha para listar.
    expect(por['Burger']).toMatchObject({ quantidade: 4, receita_centavos: 9000 })
    expect(por['Suco']).toMatchObject({ quantidade: 1, receita_centavos: 1500 })
    expect(j.itens).toHaveLength(2)
  })

  it('a ponte até o caixa traz as parcelas e fecha a conta', async () => {
    const rel = (await get(`/v1/relatorios/faturamento?${PERIODO}`)).json()
    expect(rel).toMatchObject({
      sinais_centavos: 1800, // 1000 do pedido em andamento + 800 do cancelado
      a_devolver_centavos: 800,
      vendas_diretas_caixa_centavos: 1200,
      fiado_recebido_centavos: 700,
      fiado_das_vendas_centavos: 1500,
    })
    // 13600 + 1800 + 1200 + 700 - 1500 - 800
    expect(rel.caixa_centavos).toBe(15000)
  })
})
