// Salão nos relatórios: nome da loja quando a visão junta lojas (kenji-r4-001) e custo/lucro pela
// ficha técnica das comandas, com o multiplicador do tamanho em comanda_itens.opcoes (patricia-r4).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi,
  poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarRelatoriosRoutes } from './routes'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('relatorios: salão por loja e custo', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, l1: string, l2: string
  let nome1: string, nome2: string

  const salao = (lojas: 'ativa' | 'todas') =>
    app.inject({
      method: 'GET',
      url: `/v1/relatorios/salao?de=2026-03-10&ate=2026-03-10&lojas=${lojas}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': l1 },
    })

  async function mesa(loja: string, nome: string) {
    return (await poolSuper.query(
      `insert into public.mesas (loja_id, nome) values ($1, $2) returning id`, [loja, nome])).rows[0].id as string
  }
  async function comanda(loja: string, mesaId: string, total: number) {
    return (await poolSuper.query(
      `insert into public.comandas (loja_id, mesa_id, status, aberta_por_user_id, aberta_em, fechada_em, total_centavos)
       values ($1, $2, 'fechada', $3, '2026-03-10T18:00:00Z', '2026-03-10T20:00:00Z', $4) returning id`,
      [loja, mesaId, dono, total])).rows[0].id as string
  }
  const linhaItem = (loja: string, comandaId: string, itemId: string, nome: string, qtd: number, preco: number, opcoes: unknown[] = []) =>
    poolSuper.query(
      `insert into public.comanda_itens (loja_id, comanda_id, item_id, nome_item, quantidade, preco_unitario_centavos, opcoes)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [loja, comandaId, itemId, nome, qtd, preco, JSON.stringify(opcoes)])

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    l1 = await criarLoja(conta)
    l2 = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    const nomes = (await poolSuper.query('select id, nome from public.lojas where id = any($1)', [[l1, l2]])).rows as
      { id: string; nome: string }[]
    nome1 = nomes.find((n) => n.id === l1)!.nome
    nome2 = nomes.find((n) => n.id === l2)!.nome

    // Loja 1: mesa com bolo (ficha, 2 kg dobra o custo) e torta (sem ficha). Loja 2: só uma mesa homônima.
    const cat = (await poolSuper.query(
      `insert into public.categorias (loja_id, nome) values ($1, 'Doces') returning id`, [l1])).rows[0].id as string
    const insumo = (await poolSuper.query(
      `insert into public.insumos (loja_id, nome, unidade, custo_unitario_centavos) values ($1, 'Farinha', 'kg', 500) returning id`,
      [l1])).rows[0].id as string
    const bolo = (await poolSuper.query(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1, $2, 'Bolo', 10000) returning id`,
      [l1, cat])).rows[0].id as string
    const torta = (await poolSuper.query(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1, $2, 'Torta', 8000) returning id`,
      [l1, cat])).rows[0].id as string
    await poolSuper.query(
      `insert into public.fichas_tecnicas (loja_id, item_id, insumo_id, quantidade) values ($1, $2, $3, 2)`, [l1, bolo, insumo])
    const grupo = randomUUID()
    await poolSuper.query(
      `insert into public.grupos_opcoes (id, loja_id, nome, tipo) values ($1, $2, 'Tamanho', 'tamanho')`, [grupo, l1])
    const doisKg = (await poolSuper.query(
      `insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1, $2, '2 kg', 10000) returning id`,
      [l1, grupo])).rows[0].id as string
    await poolSuper.query(
      `insert into public.ficha_multiplicadores (loja_id, item_id, opcao_id, multiplicador) values ($1, $2, $3, 2)`,
      [l1, bolo, doisKg])

    const m1 = await mesa(l1, 'Mesa 1')
    const c1 = await comanda(l1, m1, 20000)
    // Bolo de 2 kg: custo 2 x R$ 5,00 x 2 = R$ 20,00 (2000 centavos).
    await linhaItem(l1, c1, bolo, 'Bolo', 1, 20000, [{ opcao_id: doisKg, grupo: 'Tamanho', nome: '2 kg', preco_centavos: 10000 }])
    const m2 = await mesa(l1, 'Mesa 2')
    const c2 = await comanda(l1, m2, 8000)
    await linhaItem(l1, c2, torta, 'Torta', 1, 8000)

    const m3 = await mesa(l2, 'Mesa 1')
    await comanda(l2, m3, 5000)

    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('relatorios-salao-teste', 'error'),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'relatorios', plugin: criarRelatoriosRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of [l1, l2]) {
      await poolSuper.query('delete from public.comandas where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.mesas where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('todas as lojas: a mesa leva o nome da loja, e as mesas homônimas ficam distintas', async () => {
    const j = (await salao('todas')).json()
    const rotulos = j.linhas.map((l: { rotulo: string }) => l.rotulo)
    expect(rotulos).toContain(`Mesa 1 (${nome1})`)
    expect(rotulos).toContain(`Mesa 1 (${nome2})`)
    expect(rotulos).toContain(`Mesa 2 (${nome1})`)
    expect(j.linhas).toHaveLength(3)
  })

  it('uma loja só: o rótulo fica só com o nome da mesa', async () => {
    const j = (await salao('ativa')).json()
    expect(j.linhas.map((l: { rotulo: string }) => l.rotulo).sort()).toEqual(['Mesa 1', 'Mesa 2'])
  })

  it('custo da ficha técnica com o multiplicador do tamanho; sem ficha, sem custo cadastrado', async () => {
    const j = (await salao('ativa')).json()
    const por = Object.fromEntries(j.linhas.map((l: { rotulo: string }) => [l.rotulo, l]))
    expect(por['Mesa 1']).toMatchObject({
      faturamento_centavos: 20000, custo_centavos: 2000, lucro_centavos: 18000, quantidade_sem_custo: 0,
    })
    expect(por['Mesa 2']).toMatchObject({ custo_centavos: null, lucro_centavos: null, quantidade_sem_custo: 1 })
    expect(j.total_faturamento_centavos).toBe(28000)
  })
})
