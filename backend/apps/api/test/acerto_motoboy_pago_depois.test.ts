// Leva 10 (L10C): entrega concluída depois de o acerto do dia ser pago vai para o próximo acerto aberto
// (o motoboy nunca perde o valor), e o fixo por dia não gera estorno negativo.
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
if (!online) console.warn('[acerto_motoboy_pago_depois] banco inacessivel: integracao PULADA.')

const hoje = new Date().toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })

d('acerto do motoboy: entrega depois do pago e fixo sem estorno', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = ''
  let loja = ''
  let zona = ''
  let porEntrega = ''
  let fixoDia = ''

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
  const pedido = async (codigo: string, motoboy: string) => (await poolSuper.query<{ id: string }>(
    `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, total_centavos,
            motoboy_id, zona_id, entregue_em)
     values ($1, $2, 'entregue', 'entrega', 3000, 3000, $3, $4, now()) returning id`,
    [loja, codigo, motoboy, zona])).rows[0]!.id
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
      logger: criarLogger('acerto-pago-depois', 'silent'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'pedidos', plugin: pedidosRoutes },
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(criarCifra('master-key-l10c-0123456789-abcdefghijkl')) },
      ],
    })
    await app.ready()
    zona = (await poolSuper.query<{ id: string }>(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1, 'Centro', 'bairro', 'Centro', 500, 700) returning id`, [loja])).rows[0]!.id
    porEntrega = await novoMotoboy('Por entrega', 'por_entrega')
    fixoDia = await novoMotoboy('Fixo dia', 'fixo')
  })
  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  const somar = (iso: string, dias: number) => {
    const t = new Date(`${iso}T12:00:00Z`)
    t.setUTCDate(t.getUTCDate() + dias)
    return t.toISOString().slice(0, 10)
  }

  it('Entrega concluída depois de o acerto ser pago entra no saldo, com a data real (cida-r7v-05)', async () => {
    // Uma entrega de hoje, paga pelo acerto (pelo saldo, sem período).
    await pedido('PD-0', porEntrega)
    const pago0 = await chamar('POST', '/v1/contas-pagar/acertos/pagar', { motoboy_id: porEntrega, total_centavos: 700 })
    expect(pago0.status, JSON.stringify(pago0.corpo)).toBe(200)
    // Depois do pago, um pedido é concluído hoje.
    await pedido('PD-1', porEntrega)
    // A entrega fica na data real (hoje): o período de hoje mostra as duas, uma paga e uma em aberto.
    const hojeLinha = await acerto(porEntrega, hoje, hoje)
    expect(hojeLinha).toMatchObject({ qtd_entregas: 2, total_centavos: 1400, pago: false, pago_centavos: 700, a_pagar_centavos: 700 })
    // O saldo não depende do período: uma consulta de outro dia também mostra o que falta pagar.
    const outroDia = await acerto(porEntrega, somar(hoje, 1), somar(hoje, 3))
    expect(outroDia).toMatchObject({ qtd_entregas: 0, a_pagar_centavos: 700 })
    // Ler de novo não duplica.
    expect((await acerto(porEntrega, hoje, hoje))!.total_centavos).toBe(1400)
    // O cartão "a pagar" (acerto da conta) bate: só o que não está em acerto pago.
    const conta = await chamar('GET', `/v1/contas-pagar/acertos/conta?de=${hoje}&ate=${somar(hoje, 1)}`)
    expect(conta.status, JSON.stringify(conta.corpo)).toBe(200)
    const m = conta.corpo.motoboys.find((x: { lojas: { motoboy_id: string }[] }) => x.lojas[0]!.motoboy_id === porEntrega)
    expect(m.a_pagar_centavos).toBe(700)
    expect(conta.corpo.a_pagar_centavos).toBeGreaterThanOrEqual(700)
    // Total errado é recusado; o saldo certo paga e zera.
    const errado = await chamar('POST', '/v1/contas-pagar/acertos/pagar', { motoboy_id: porEntrega, total_centavos: 1400 })
    expect(errado.status).toBe(409)
    const pago = await chamar('POST', '/v1/contas-pagar/acertos/pagar', { motoboy_id: porEntrega, total_centavos: 700 })
    expect(pago.status, JSON.stringify(pago.corpo)).toBe(200)
    expect(await acerto(porEntrega, hoje, hoje)).toMatchObject({ pago: true, a_pagar_centavos: 0, pago_centavos: 1400 })
    // Nada em aberto: pagar de novo recusa por total divergente.
    const de_novo = await chamar('POST', '/v1/contas-pagar/acertos/pagar', { motoboy_id: porEntrega, total_centavos: 700 })
    expect(de_novo.status).toBe(409)
  })

  it('Fixo por dia: estornar a única entrega tira o dia e não lança ajuste negativo', async () => {
    const f = await pedido('PD-2', fixoDia)
    expect(await acerto(fixoDia)).toMatchObject({ dias_trabalhados: 1, total_centavos: 5000 })
    expect((await status(f, 'pronto', { confirmar_voltar_entregue: true })).status).toBe(200)
    expect(await acerto(fixoDia)).toMatchObject({ dias_trabalhados: 0, ajustes_centavos: 0, total_centavos: 0 })
  })
})
