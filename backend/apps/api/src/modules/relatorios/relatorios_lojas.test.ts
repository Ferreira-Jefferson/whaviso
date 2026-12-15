// Relatorios na visao "todas as lojas": soma, dimensao Loja, motoboy unico da conta e isolamento.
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

d('relatorios: todas as lojas', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, gerente1: string, atendente1: string, donoB: string
  let l1: string, l2: string, lojaB: string
  let grupoMoto: string
  let seq = 0

  const vendas = (user: string, loja: string, body: Record<string, unknown>) =>
    app.inject({
      method: 'POST', url: '/v1/relatorios/vendas',
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      payload: { de: '2026-03-10', ate: '2026-03-10', lojas: 'todas', ...body },
    })

  async function pedido(loja: string, total: number, motoboyId: string | null) {
    const id = randomUUID()
    await poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, origem, subtotal_centavos, total_centavos, criado_em, motoboy_id)
       values ($1,$2,$3,'entregue','manual',$4,$4,'2026-03-10T15:00:00Z',$5)`,
      [id, loja, `RL${++seq}`, total, motoboyId],
    )
    await poolSuper.query(
      `insert into public.itens_pedido (pedido_id, loja_id, nome_snapshot, preco_unitario_centavos, quantidade, total_centavos)
       values ($1,$2,'Burger',$3,1,$3)`, [id, loja, total],
    )
  }

  async function motoboy(loja: string, nome: string, grupo: string | null) {
    const r = (await poolSuper.query(
      `insert into public.motoboys (loja_id, nome, motoboy_conta_id) values ($1,$2,$3) returning id, motoboy_conta_id`,
      [loja, nome, grupo])).rows[0]
    return { id: r.id as string, grupo: r.motoboy_conta_id as string }
  }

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
    const m1 = await motoboy(l1, 'Kenji', null)
    grupoMoto = m1.grupo
    const m2 = await motoboy(l2, 'Kenji', grupoMoto)
    await pedido(l1, 5000, m1.id)
    await pedido(l1, 2000, null)
    await pedido(l2, 3000, m2.id)
    await pedido(lojaB, 777777, null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('relatorios-lojas-teste', 'error'),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'relatorios', plugin: criarRelatoriosRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of [l1, l2, lojaB]) {
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.motoboys where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('dimensao Loja: uma linha por loja da conta, nunca a de outra conta', async () => {
    const j = (await vendas(dono, l1, { agrupar_por: 'loja' })).json()
    expect(j.linhas).toHaveLength(2)
    expect(j.total_faturamento_centavos).toBe(10000)
    expect(j.linhas.map((l: { chave: string }) => l.chave)).not.toContain(lojaB)
    expect(JSON.stringify(j)).not.toContain('777777')
  })

  it('motoboy no consolidado: a mesma pessoa tem uma linha por loja, com o nome da loja (kenji-p3)', async () => {
    const j = (await vendas(dono, l1, { agrupar_por: 'motoboy' })).json()
    const nomes = (await poolSuper.query('select id, nome from public.lojas where id = any($1)', [[l1, l2]])).rows as
      { id: string; nome: string }[]
    const nomeDe = (id: string) => nomes.find((n) => n.id === id)!.nome
    const l1Linha = j.linhas.find((l: { chave: string }) => l.chave === `${grupoMoto}:${l1}`)
    const l2Linha = j.linhas.find((l: { chave: string }) => l.chave === `${grupoMoto}:${l2}`)
    expect(l1Linha.rotulo).toBe(`Kenji (${nomeDe(l1)})`)
    expect(l1Linha.faturamento_centavos).toBe(5000)
    expect(l2Linha.rotulo).toBe(`Kenji (${nomeDe(l2)})`)
    expect(l2Linha.faturamento_centavos).toBe(3000)
    // Sem consolidar, cada loja tem o seu motoboy separado.
    const so = (await vendas(dono, l1, { agrupar_por: 'motoboy', lojas: 'ativa' })).json()
    expect(so.linhas.find((l: { chave: string }) => l.chave.startsWith(grupoMoto))).toBeUndefined()
    expect(so.total_faturamento_centavos).toBe(7000)
  })

  it('filtro por motoboy da conta cobre as duas lojas', async () => {
    const j = (await vendas(dono, l1, {
      agrupar_por: 'dia', filtros: [{ dimensao: 'motoboy', valores: [grupoMoto] }],
    })).json()
    expect(j.total_faturamento_centavos).toBe(8000)
  })

  it('gerente de uma loja so: "todas" devolve so a loja dele', async () => {
    const j = (await vendas(gerente1, l1, { agrupar_por: 'loja' })).json()
    expect(j.linhas.map((l: { chave: string }) => l.chave)).toEqual([l1])
  })

  it('atendente nao ve relatorios; outra conta nao alcanca as lojas desta', async () => {
    expect((await vendas(atendente1, l1, { agrupar_por: 'loja' })).statusCode).toBe(403)
    expect([403, 404]).toContain((await vendas(donoB, l1, { agrupar_por: 'loja' })).statusCode)
    const j = (await vendas(donoB, lojaB, { agrupar_por: 'loja' })).json()
    expect(j.linhas.map((l: { chave: string }) => l.chave)).toEqual([lojaB])
  })

  it('catalogo de dimensoes consolidado oferece Loja e motoboy da conta, sem grupos de opcao', async () => {
    const r = await app.inject({
      method: 'GET', url: '/v1/relatorios/dimensoes?lojas=todas',
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': l1 },
    })
    const dims = r.json().dimensoes as { chave: string; valores: { chave: string }[] | null }[]
    expect(dims.find((x) => x.chave === 'loja')!.valores!.map((v) => v.chave).sort()).toEqual([l1, l2].sort())
    expect(dims.find((x) => x.chave === 'motoboy')!.valores!.map((v) => v.chave)).toContain(grupoMoto)
    expect(dims.some((x) => x.chave.startsWith('opcao:'))).toBe(false)
  })
})
