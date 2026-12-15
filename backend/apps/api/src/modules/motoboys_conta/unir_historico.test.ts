// Unir motoboys (patricia, fase 1): dois cadastros da mesma pessoa viram um só, e as entregas, os
// ajustes e o acerto já pago continuam intactos. Usa a app real com os dois módulos (motoboys-conta
// e contas-pagar) para provar a leitura do acerto antes e depois da união.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { motoboysContaRoutes } from './routes'
// Harness de teste: precisa do módulo de acerto para provar a leitura (única exceção à fronteira).
// eslint-disable-next-line boundaries/element-types
import { criarContasPagarRoutes } from '../contas_pagar/routes'
// eslint-disable-next-line boundaries/element-types
import { cifra, semearMotoboy, semearPedidoEntregue, semearZona } from '../contas_pagar/test/apoio'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

const DE = '2026-03-01'
const ATE = '2026-03-31'

d('motoboys_conta: unir preserva histórico e acerto', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', conta = '', l1 = '', l2 = ''
  let kenjiL1 = '', kenjiL2 = '', grupo1 = '', grupo2 = ''
  const pedidosL1: string[] = []
  const pedidosL2: string[] = []

  const chamar = (prefixo: 'motoboys-conta' | 'contas-pagar', loja: string, metodo: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({
      method: metodo, url: `/v1/${prefixo}${url}`, payload,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
    })
  const acertoConta = async () =>
    (await chamar('contas-pagar', l1, 'GET', `/acertos/conta?de=${DE}&ate=${ATE}`)).json()

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    conta = await criarConta(cen, dono)
    l1 = await criarLoja(conta)
    l2 = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    const zona1 = await semearZona(l1, 700)
    const zona2 = await semearZona(l2, 900)
    // Dois cadastros da mesma pessoa, um por loja, cada um com a sua identidade.
    kenjiL1 = await semearMotoboy(l1, 'Kenji', { regime: 'por_entrega' })
    kenjiL2 = await semearMotoboy(l2, 'Kenji Moto', { regime: 'por_entrega' })
    const g = async (id: string) =>
      (await poolSuper.query<{ g: string }>('select motoboy_conta_id as g from public.motoboys where id = $1', [id])).rows[0]!.g
    grupo1 = await g(kenjiL1)
    grupo2 = await g(kenjiL2)
    pedidosL1.push(
      await semearPedidoEntregue(l1, { motoboyId: kenjiL1, zonaId: zona1, entregueEmUtc: '2026-03-05T15:00:00Z' }),
      await semearPedidoEntregue(l1, { motoboyId: kenjiL1, zonaId: zona1, entregueEmUtc: '2026-03-06T15:00:00Z' }),
    )
    pedidosL2.push(await semearPedidoEntregue(l2, { motoboyId: kenjiL2, zonaId: zona2, entregueEmUtc: '2026-03-07T15:00:00Z' }))
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi, logger: criarLogger('unir-historico', 'error'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'motoboys-conta', plugin: motoboysContaRoutes },
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(cifra) },
      ],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of [l1, l2]) await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    await poolSuper.query('delete from public.motoboys_conta where conta_id = $1', [conta]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('antes de unir: duas pessoas no acerto da conta; a loja 1 já tem ajuste e acerto pago', async () => {
    const antes = await acertoConta()
    expect(antes.motoboys).toHaveLength(2)
    expect(antes.total_centavos).toBe(700 * 2 + 900)

    const ajuste = await chamar('contas-pagar', l1, 'POST', '/acertos/ajuste', {
      motoboy_id: kenjiL1, valor_centavos: 500, descricao: 'Bônus de chuva', data: '2026-03-08',
    })
    expect(ajuste.statusCode, ajuste.body).toBe(201)
    const pago = await chamar('contas-pagar', l1, 'POST', '/acertos/pagar', {
      motoboy_id: kenjiL1, de: DE, ate: ATE, total_centavos: 700 * 2 + 500,
    })
    expect(pago.statusCode, pago.body).toBe(200)
  })

  it('unir: vira uma pessoa só na lista da conta, sem apagar nenhuma linha', async () => {
    const r = await chamar('motoboys-conta', l1, 'POST', `/${grupo1}/unir`, { outro_id: grupo2 })
    expect(r.statusCode, r.body).toBe(200)
    const itens = r.json().itens as Array<{ id: string; lojas: Array<{ loja_id: string }> }>
    expect(itens.find((i) => i.id === grupo2)).toBeUndefined()
    const unido = itens.find((i) => i.id === grupo1)!
    expect(unido.lojas.map((l) => l.loja_id).sort()).toEqual([l1, l2].sort())

    const linhas = (await poolSuper.query<{ id: string; motoboy_conta_id: string; ativo: boolean }>(
      'select id, motoboy_conta_id, ativo from public.motoboys where id = any($1)', [[kenjiL1, kenjiL2]])).rows
    expect(linhas).toHaveLength(2)
    expect(linhas.every((l) => l.motoboy_conta_id === grupo1 && l.ativo)).toBe(true)
  })

  it('histórico: as entregas continuam ligadas ao mesmo cadastro de cada loja', async () => {
    const dono1 = (await poolSuper.query<{ motoboy_id: string }>(
      'select motoboy_id from public.pedidos where id = any($1)', [pedidosL1])).rows
    expect(dono1.map((p) => p.motoboy_id)).toEqual([kenjiL1, kenjiL1])
    const dono2 = (await poolSuper.query<{ motoboy_id: string }>(
      'select motoboy_id from public.pedidos where id = any($1)', [pedidosL2])).rows
    expect(dono2.map((p) => p.motoboy_id)).toEqual([kenjiL2])
  })

  it('acerto da conta: uma linha só, com as 3 entregas, o ajuste e a loja de cada lançamento', async () => {
    const depois = await acertoConta()
    expect(depois.motoboys).toHaveLength(1)
    const k = depois.motoboys[0]
    expect(k.motoboy_conta_id).toBe(grupo1)
    expect(k.qtd_entregas).toBe(3)
    expect(k.total_centavos).toBe(700 * 2 + 900 + 500)
    expect(depois.total_centavos).toBe(2800)
    expect(k.lojas).toHaveLength(2)
    const entregas = k.lancamentos.filter((l: { tipo: string }) => l.tipo === 'entrega')
    expect(entregas).toHaveLength(3)
    expect(k.lancamentos.some((l: { tipo: string; valor_centavos: number }) => l.tipo === 'ajuste' && l.valor_centavos === 500)).toBe(true)
    expect(new Set(k.lancamentos.map((l: { loja_id: string }) => l.loja_id))).toEqual(new Set([l1, l2]))
  })

  it('acerto por loja continua pago por loja: a loja 1 segue paga, a loja 2 segue em aberto', async () => {
    const depois = await acertoConta()
    const porLoja = new Map<string, { pago: boolean; total_centavos: number }>(
      depois.motoboys[0].lojas.map((l: { loja_id: string; pago: boolean; total_centavos: number }) => [l.loja_id, l]),
    )
    expect(porLoja.get(l1)).toMatchObject({ pago: true, total_centavos: 1900 })
    expect(porLoja.get(l2)).toMatchObject({ pago: false, total_centavos: 900 })
    const pagos = (await poolSuper.query<{ motoboy_id: string; total_pago_centavos: number }>(
      "select motoboy_id, total_pago_centavos from public.acertos_motoboy where loja_id = any($1) and status = 'pago'", [[l1, l2]])).rows
    expect(pagos).toEqual([{ motoboy_id: kenjiL1, total_pago_centavos: 1900 }])

    const soLoja2 = await chamar('contas-pagar', l2, 'GET', `/acertos?de=${DE}&ate=${ATE}`)
    expect(soLoja2.statusCode).toBe(200)
    expect(soLoja2.json().linhas).toHaveLength(1)
    expect(soLoja2.json().linhas[0].total_centavos).toBe(900)
  })

  it('a união fica na auditoria, só com ids', async () => {
    const ev = (await poolSuper.query<{ detalhes: Record<string, unknown> }>(
      "select detalhes from public.eventos where tipo = 'motoboy_conta.unido' and entidade_id = $1", [grupo1])).rows
    expect(ev).toHaveLength(1)
    expect(Object.keys(ev[0]!.detalhes).sort()).toEqual(['outro_id', 'user_id'])
  })
})
