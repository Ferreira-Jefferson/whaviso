// Visao "todas as lojas" do dashboard: soma, quebra por loja e isolamento (conta e acesso por loja).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarDashboardRoutes } from './routes'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('dashboard: todas as lojas', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, gerente1: string, atendente1: string, donoB: string
  let l1: string, l2: string, lojaB: string
  let seq = 0

  const pedido = (loja: string, total: number, status = 'entregue') =>
    poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, origem, subtotal_centavos, total_centavos, criado_em, entregue_em)
       values ($1,$2,$3,$4,'manual',$5,$5,'2026-03-10T15:00:00Z',$6)`,
      [randomUUID(), loja, `T${++seq}`, status, total, status === 'entregue' ? '2026-03-10T16:00:00Z' : null],
    )

  const geral = (user: string, loja: string, lojas: string) =>
    app.inject({
      method: 'GET',
      url: `/v1/dashboard/geral?de=2026-03-10&ate=2026-03-10&lojas=${lojas}`,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
    })

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    gerente1 = await criarUsuario(cen)
    atendente1 = await criarUsuario(cen)
    donoB = await criarUsuario(cen)
    const contaA = await criarConta(cen, dono)
    const contaB = await criarConta(cen, donoB)
    l1 = await criarLoja(contaA)
    l2 = await criarLoja(contaA)
    lojaB = await criarLoja(contaB)
    await criarMembro(contaA, dono, 'dono', null)
    await criarMembro(contaA, gerente1, 'gerente', l1)
    await criarMembro(contaA, atendente1, 'atendente', l1)
    await criarMembro(contaB, donoB, 'dono', null)
    await pedido(l1, 5000)
    await pedido(l1, 1000, 'novo')
    await pedido(l2, 3000)
    await pedido(lojaB, 777777)
    // Salão: comandas fechadas em l1 (R$ 11,50) e l2 (R$ 4,80), no mesmo dia.
    for (const [loja, total] of [[l1, 1150], [l2, 480]] as const) {
      const mesa = (await poolSuper.query(
        `insert into public.mesas (loja_id, nome) values ($1, 'M1') returning id`, [loja])).rows[0].id as string
      await poolSuper.query(
        `insert into public.comandas (loja_id, mesa_id, status, aberta_por_user_id, aberta_em, fechada_em, total_centavos)
         values ($1, $2, 'fechada', $3, '2026-03-10T16:00:00Z', '2026-03-10T17:00:00Z', $4)`,
        [loja, mesa, dono, total])
    }
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('dashboard-lojas-teste', 'error'),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'dashboard', plugin: criarDashboardRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of [l1, l2, lojaB]) {
      await poolSuper.query('delete from public.comandas where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('dono em "todas": soma as lojas da conta e quebra por loja; nunca a de outra conta', async () => {
    const j = (await geral(dono, l1, 'todas')).json()
    expect(j.resumo.total_pedidos).toBe(3)
    expect(j.resumo.faturamento_realizado_centavos).toBe(8000 + 1150 + 480)
    expect(j.por_loja).toHaveLength(2)
    const por = Object.fromEntries(j.por_loja.map((l: { loja_id: string }) => [l.loja_id, l]))
    expect(por[l1].total_pedidos).toBe(2)
    expect(por[l1].faturamento_realizado_centavos).toBe(5000 + 1150)
    expect(por[l1].faturamento_salao_centavos).toBe(1150)
    // Ticket médio conta as comandas do salão junto com os pedidos entregues (patricia-r4).
    expect(por[l1].ticket_medio_centavos).toBe(3075) // (5000 + 1150) / (1 entregue + 1 comanda)
    expect(por[l2].ticket_medio_centavos).toBe(1740) // (3000 + 480) / (1 + 1)
    expect(j.resumo.ticket_medio_centavos).toBe(2408) // 9630 / 4
    expect(por[l2].faturamento_realizado_centavos).toBe(3000 + 480)
    // A soma da coluna "Por loja" fecha com o cartão de resumo (inclui o salão).
    const soma = j.por_loja.reduce((t: number, l: { faturamento_realizado_centavos: number }) => t + l.faturamento_realizado_centavos, 0)
    expect(soma).toBe(j.resumo.faturamento_realizado_centavos)
    expect(por[lojaB]).toBeUndefined()
    expect(JSON.stringify(j)).not.toContain('777777')
  })

  it('"ativa" continua so a loja ativa e nao traz quebra', async () => {
    const j = (await geral(dono, l2, 'ativa')).json()
    expect(j.resumo.total_pedidos).toBe(1)
    expect(j.por_loja).toBeNull()
  })

  it('gerente de uma loja so: "todas" devolve so a loja dele', async () => {
    const j = (await geral(gerente1, l1, 'todas')).json()
    expect(j.por_loja.map((l: { loja_id: string }) => l.loja_id)).toEqual([l1])
    expect(j.resumo.total_pedidos).toBe(2)
  })

  it('atendente em "todas": contagens sem dinheiro', async () => {
    const j = (await geral(atendente1, l1, 'todas')).json()
    expect(j.resumo.faturamento_realizado_centavos).toBeNull()
    expect(j.por_loja[0].faturamento_realizado_centavos).toBeNull()
  })

  it('outra conta nao enxerga as lojas desta, nem com x-loja-id forjado', async () => {
    expect([403, 404]).toContain((await geral(donoB, l1, 'todas')).statusCode)
    const j = (await geral(donoB, lojaB, 'todas')).json()
    expect(j.por_loja.map((l: { loja_id: string }) => l.loja_id)).toEqual([lojaB])
  })
})
