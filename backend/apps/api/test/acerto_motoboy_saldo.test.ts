// Tema 7 da revisão de simplicidade: o acerto do motoboy é por saldo. O lançamento nasce quando o pedido
// vira entregue, o pagamento marca o que cobriu (acerto_id) e o período só filtra a consulta.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { pedidosRoutes } from '../src/modules/pedidos'
import { criarContasPagarRoutes } from '../src/modules/contas_pagar'
import { criarCifra } from '@whaviso/shared/cifra'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})
const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[acerto_motoboy_saldo] banco inacessivel: integracao PULADA.')

const hoje = new Date().toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })

d('acerto do motoboy por saldo', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = ''
  let loja = ''
  let zona = ''
  let porEntrega = ''

  const chamar = async (metodo: 'GET' | 'POST', url: string, payload?: unknown) => {
    const r = await app.inject({
      method: metodo, url,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      ...(payload === undefined ? {} : { payload: payload as object }),
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
    return { status: r.statusCode, corpo: (r.body ? r.json() : null) as any }
  }
  const acerto = async (motoboy: string, de = hoje, ate = hoje) => {
    const r = await chamar('GET', `/v1/contas-pagar/acertos?de=${de}&ate=${ate}`)
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    return r.corpo.linhas.find((l: { motoboy_id: string }) => l.motoboy_id === motoboy) as {
      total_centavos: number; qtd_entregas: number; dias_trabalhados: number; ajustes_centavos: number
    } | undefined
  }
  const status = (id: string, para: string, extra: Record<string, unknown> = {}) =>
    chamar('POST', `/v1/pedidos/${id}/status`, { para, ...extra })
  const novoMotoboy = async (nome: string, regime: string) => {
    const cargo = (await poolSuper.query<{ id: string }>(
      "select id from public.cargos where chave = 'motoboy' and loja_id is null")).rows[0]!.id
    const pessoa = (await poolSuper.query<{ id: string }>(
      'insert into public.pessoas (loja_id, nome, cargo_id) values ($1, $2, $3) returning id', [loja, nome, cargo])).rows[0]!.id
    return (await poolSuper.query<{ id: string }>(
      `insert into public.motoboys (loja_id, pessoa_id, nome, regime_pagamento, periodicidade_fixo, valor_fixo_centavos)
       values ($1, $2, $3, $4::regime_pagamento, 'dia', 5000) returning id`, [loja, pessoa, nome, regime])).rows[0]!.id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('acerto-saldo', 'silent'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'pedidos', plugin: pedidosRoutes },
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(criarCifra('master-key-saldo-0123456789-abcdefghijkl')) },
      ],
    })
    await app.ready()
    zona = (await poolSuper.query<{ id: string }>(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1, 'Centro', 'bairro', 'Centro', 500, 700) returning id`, [loja])).rows[0]!.id
    porEntrega = await novoMotoboy('Por entrega', 'por_entrega')
  })
  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  const pedidoPronto = async (codigo: string, motoboy: string) => (await poolSuper.query<{ id: string }>(
    `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, total_centavos, motoboy_id, zona_id)
     values ($1, $2, 'pronto', 'entrega', 3000, 3000, $3, $4) returning id`,
    [loja, codigo, motoboy, zona])).rows[0]!.id
  const lancamentos = (motoboy: string) => poolSuper.query<{ data: string; valor_centavos: number; acerto_id: string | null }>(
    `select to_char(data, 'YYYY-MM-DD') as data, valor_centavos, acerto_id from public.motoboy_lancamentos
      where motoboy_id = $1 and tipo = 'entrega'`, [motoboy])

  it('o lançamento nasce quando o pedido vira entregue, com a data real, sem abrir o acerto', async () => {
    const id = await pedidoPronto('SD-1', porEntrega)
    expect((await lancamentos(porEntrega)).rows).toHaveLength(0)
    const rs = await status(id, 'entregue', { forma_pagamento: 'dinheiro' }); expect(rs.status, JSON.stringify(rs.corpo)).toBe(200)
    expect((await lancamentos(porEntrega)).rows).toEqual([{ data: hoje, valor_centavos: 700, acerto_id: null }])
  })

  it('o acerto pago marca os lançamentos que cobriu e a pagar é a soma dos que ficaram sem acerto', async () => {
    const pagar = await chamar('POST', '/v1/contas-pagar/acertos/pagar', { motoboy_id: porEntrega, total_centavos: 700 })
    expect(pagar.status, JSON.stringify(pagar.corpo)).toBe(200)
    const cobertos = (await lancamentos(porEntrega)).rows
    expect(cobertos.every((l) => l.acerto_id === pagar.corpo.id)).toBe(true)
    // Entregue depois do pago: fica sem acerto, na data real.
    const id = await pedidoPronto('SD-2', porEntrega)
    await status(id, 'entregue', { forma_pagamento: 'dinheiro' })
    const abertos = (await lancamentos(porEntrega)).rows.filter((l) => l.acerto_id === null)
    expect(abertos).toEqual([{ data: hoje, valor_centavos: 700, acerto_id: null }])
    expect(await acerto(porEntrega)).toMatchObject({ a_pagar_centavos: 700, pago_centavos: 700, pago: false })
  })

  it('o ledger segue append-only: só o acerto_id liga uma vez, o resto não muda', async () => {
    await expect(poolSuper.query(
      "update public.motoboy_lancamentos set valor_centavos = 1 where motoboy_id = $1", [porEntrega])).rejects.toThrow(/append-only/)
    // O lançamento já coberto não troca de acerto.
    await expect(poolSuper.query(
      "update public.motoboy_lancamentos set acerto_id = null where motoboy_id = $1 and acerto_id is not null", [porEntrega]))
      .rejects.toThrow(/append-only/)
  })

  it('Esta loja é a consulta de Todas as lojas com filtro de loja: os valores batem', async () => {
    const loja1 = await chamar('GET', `/v1/contas-pagar/acertos?de=${hoje}&ate=${hoje}`)
    const conta = await chamar('GET', `/v1/contas-pagar/acertos/conta?de=${hoje}&ate=${hoje}`)
    const l = loja1.corpo.linhas.find((x: { motoboy_id: string }) => x.motoboy_id === porEntrega)
    const c = conta.corpo.motoboys.find((x: { lojas: { motoboy_id: string }[] }) => x.lojas[0]!.motoboy_id === porEntrega)
    expect(c.lojas[0]).toMatchObject({
      qtd_entregas: l.qtd_entregas, total_centavos: l.total_centavos, a_pagar_centavos: l.a_pagar_centavos, pago: l.pago,
    })
    expect(c.a_pagar_centavos).toBe(l.a_pagar_centavos)
  })
})
