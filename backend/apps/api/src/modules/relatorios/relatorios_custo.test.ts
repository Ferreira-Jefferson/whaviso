// Custo e lucro nos relatórios de vendas (patricia-r3, pendência). O custo vem da ficha técnica com o
// multiplicador por tamanho (migration 0114). Item sem ficha ou com insumo sem custo nunca vira lucro falso.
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

d('relatorios: custo e lucro pela ficha técnica', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, loja: string
  let seq = 0

  const vendas = (agrupar_por: string) =>
    app.inject({
      method: 'POST',
      url: '/v1/relatorios/vendas',
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      payload: { de: '2026-03-01', ate: '2026-03-31', agrupar_por },
    })

  const insumo = async (nome: string, custo: number | null) =>
    (await poolSuper.query(
      `insert into public.insumos (loja_id, nome, unidade, custo_unitario_centavos) values ($1, $2, 'kg', $3) returning id`,
      [loja, nome, custo])).rows[0].id as string
  let categoria = ''
  const item = async (nome: string, preco: number) =>
    (await poolSuper.query(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1, $2, $3, $4) returning id`,
      [loja, categoria, nome, preco])).rows[0].id as string
  const ficha = (itemId: string, insumoId: string, qtd: number) =>
    poolSuper.query(
      `insert into public.fichas_tecnicas (loja_id, item_id, insumo_id, quantidade) values ($1, $2, $3, $4)`,
      [loja, itemId, insumoId, qtd])
  async function vender(itemId: string, nome: string, qtd: number, total: number, opcaoId?: string) {
    const ped = randomUUID()
    await poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, origem, subtotal_centavos, total_centavos, criado_em)
       values ($1, $2, $3, 'entregue', 'manual', $4, $4, '2026-03-10T15:00:00Z')`,
      [ped, loja, `C${++seq}`, total])
    const ip = (await poolSuper.query(
      `insert into public.itens_pedido (pedido_id, loja_id, item_id, nome_snapshot, preco_unitario_centavos, quantidade, total_centavos)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [ped, loja, itemId, nome, Math.round(total / qtd), qtd, total])).rows[0].id as string
    if (opcaoId) {
      await poolSuper.query(
        `insert into public.itens_pedido_opcoes (item_pedido_id, loja_id, opcao_id, grupo_nome_snapshot, nome_snapshot)
         values ($1, $2, $3, 'Tamanho', '2 kg')`, [ip, loja, opcaoId])
    }
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)

    categoria = (await poolSuper.query(
      `insert into public.categorias (loja_id, nome) values ($1, 'Doces') returning id`, [loja])).rows[0].id as string
    const farinha = await insumo('Farinha', 500) // R$ 5,00 por kg
    const semPreco = await insumo('Corante', null)
    const bolo = await item('Bolo', 10000)
    const torta = await item('Torta', 8000) // sem ficha
    const pizza = await item('Pizza', 5000) // ficha com insumo sem custo
    await ficha(bolo, farinha, 2) // custo por unidade: 2 kg x R$ 5,00 = R$ 10,00
    await ficha(pizza, semPreco, 1)

    const grupo = randomUUID()
    await poolSuper.query(
      `insert into public.grupos_opcoes (id, loja_id, nome, tipo) values ($1, $2, 'Tamanho', 'tamanho')`, [grupo, loja])
    const doisKg = (await poolSuper.query(
      `insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1, $2, '2 kg', 10000) returning id`,
      [loja, grupo])).rows[0].id as string
    await poolSuper.query(
      `insert into public.ficha_multiplicadores (loja_id, item_id, opcao_id, multiplicador) values ($1, $2, $3, 2)`,
      [loja, bolo, doisKg])

    await vender(bolo, 'Bolo', 1, 10000) // custo 1000, lucro 9000
    await vender(bolo, 'Bolo', 1, 20000, doisKg) // 2 kg: custo 2000, lucro 18000
    await vender(torta, 'Torta', 2, 16000) // sem ficha
    await vender(pizza, 'Pizza', 1, 5000) // insumo sem custo
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('relatorios-custo-teste', 'error'),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'relatorios', plugin: criarRelatoriosRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    await poolSuper.query('delete from public.pedidos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('por item: custo da ficha e lucro; sem ficha ou com insumo sem custo mostra sem custo, nunca lucro falso', async () => {
    const j = (await vendas('item')).json()
    const por = Object.fromEntries(j.linhas.map((l: { chave: string }) => [l.chave, l]))
    expect(por.Bolo).toMatchObject({
      faturamento_centavos: 30000, custo_centavos: 3000, lucro_centavos: 27000, quantidade_sem_custo: 0,
    })
    expect(por.Torta).toMatchObject({ custo_centavos: null, lucro_centavos: null, quantidade_sem_custo: 2 })
    expect(por.Pizza).toMatchObject({ custo_centavos: null, lucro_centavos: null, quantidade_sem_custo: 1 })
  })

  it('por tamanho: o multiplicador da ficha dobra o custo da opção 2 kg', async () => {
    const j = (await vendas('opcao:' + (await poolSuper.query(
      `select id from public.grupos_opcoes where loja_id = $1`, [loja])).rows[0].id)).json()
    const por = Object.fromEntries(j.linhas.map((l: { chave: string }) => [l.chave, l]))
    expect(por['2 kg']).toMatchObject({ faturamento_centavos: 20000, custo_centavos: 2000, lucro_centavos: 18000 })
    expect(por['(sem opção)']).toMatchObject({ custo_centavos: 1000, lucro_centavos: 9000 })
  })

  it('total: custo e lucro só das unidades com custo conhecido, e conta as unidades sem custo', async () => {
    const j = (await vendas('item')).json()
    expect(j.total_faturamento_centavos).toBe(51000)
    expect(j.total_custo_centavos).toBe(3000)
    expect(j.total_lucro_centavos).toBe(27000)
    expect(j.total_quantidade_sem_custo).toBe(3)
  })

  it('"Mês" e os dias da semana saem com acento', async () => {
    const r = await app.inject({
      method: 'GET', url: '/v1/relatorios/dimensoes', headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
    })
    const dims = r.json().dimensoes as { chave: string; rotulo: string }[]
    expect(dims.find((x) => x.chave === 'mes')!.rotulo).toBe('Mês')
    const dow = (await vendas('dia_semana')).json()
    expect(dow.linhas[0].rotulo).toBe('Terça')
  })
})
