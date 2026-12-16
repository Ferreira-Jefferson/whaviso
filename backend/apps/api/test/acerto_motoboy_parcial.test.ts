// Leva 11 (L11F): período com parte paga mostra o pago e o que falta, o cartão conta as mesmas entregas
// que soma, estorno antigo de motoboy fixo não desconta e a virada do mês não conta um mês a mais.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { criarContasPagarRoutes } from '../src/modules/contas_pagar'
import { mesesDoPeriodo } from '../src/modules/contas_pagar/calculo'
import { criarCifra } from '@whaviso/shared/cifra'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})
const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[acerto_motoboy_parcial] banco inacessivel: integracao PULADA.')

const hoje = new Date().toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })
const somar = (iso: string, dias: number) => {
  const t = new Date(`${iso}T12:00:00Z`)
  t.setUTCDate(t.getUTCDate() + dias)
  return t.toISOString().slice(0, 10)
}

describe('mesesDoPeriodo', () => {
  it('não conta o mês de um dia depois de hoje (virada do mês)', () => {
    expect(mesesDoPeriodo('2026-12-31', '2027-01-01', '2026-12-31')).toBe(1)
    expect(mesesDoPeriodo('2026-12-01', '2027-01-01', '2026-12-31')).toBe(1)
  })
  it('período todo no passado ou no futuro segue o calendário', () => {
    expect(mesesDoPeriodo('2026-11-20', '2026-12-05', '2026-12-31')).toBe(2)
    expect(mesesDoPeriodo('2027-01-05', '2027-02-05', '2026-12-31')).toBe(2)
  })
})

d('acerto do motoboy: período com parte paga', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = ''
  let loja = ''
  let zona = ''

  const chamar = async (metodo: 'GET' | 'POST', url: string, payload?: unknown) => {
    const r = await app.inject({
      method: metodo, url,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      ...(payload === undefined ? {} : { payload: payload as object }),
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
    return { status: r.statusCode, corpo: (r.body ? r.json() : null) as any }
  }
  const linha = async (motoboy: string, de: string, ate: string) => {
    const r = await chamar('GET', `/v1/contas-pagar/acertos?de=${de}&ate=${ate}`)
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    return r.corpo.linhas.find((l: { motoboy_id: string }) => l.motoboy_id === motoboy)
  }
  const pedido = async (codigo: string, motoboy: string) => (await poolSuper.query<{ id: string }>(
    `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, total_centavos,
            motoboy_id, zona_id, entregue_em)
     values ($1, $2, 'entregue', 'entrega', 3000, 3000, $3, $4, now()) returning id`,
    [loja, codigo, motoboy, zona])).rows[0]!.id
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
      logger: criarLogger('acerto-parcial', 'silent'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(criarCifra('master-key-l11f-0123456789-abcdefghijkl')) },
      ],
    })
    await app.ready()
    zona = (await poolSuper.query<{ id: string }>(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1, 'Centro', 'bairro', 'Centro', 500, 700) returning id`, [loja])).rows[0]!.id
  })
  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('Parte paga: o período mostra o pago e o que falta, e o cartão conta as mesmas entregas', async () => {
    const mb = await novoMotoboy('Diego', 'por_entrega')
    await pedido('PA-1', mb)
    await pedido('PA-2', mb)
    expect((await linha(mb, hoje, hoje)).total_centavos).toBe(1400)
    const pagar = await chamar('POST', '/v1/contas-pagar/acertos/pagar', {
      motoboy_id: mb, de: hoje, ate: hoje, total_centavos: 1400,
    })
    expect(pagar.status, JSON.stringify(pagar.corpo)).toBe(200)
    // Uma entrega nova depois do pago cai no dia seguinte ao fim do pago.
    await pedido('PA-3', mb)
    const so = await linha(mb, hoje, hoje)
    expect(so).toMatchObject({ pago: true, a_pagar_centavos: 0, pago_centavos: 1400 })
    const amplo = await linha(mb, somar(hoje, -5), somar(hoje, 1))
    expect(amplo).toMatchObject({
      pago: false, total_centavos: 2100, pago_centavos: 1400, a_pagar_centavos: 700, pago_ate: hoje,
    })
    const conta = await chamar('GET', `/v1/contas-pagar/acertos/conta?de=${somar(hoje, -5)}&ate=${somar(hoje, 1)}`)
    const m = conta.corpo.motoboys.find((x: { lojas: { motoboy_id: string }[] }) => x.lojas[0]!.motoboy_id === mb)
    expect(m).toMatchObject({ qtd_entregas: 3, qtd_entregas_a_pagar: 1, a_pagar_centavos: 700 })
    expect(m.lojas[0].pago).toBe(false)
  })

  it('Fixo: estorno antigo de entrega fica fora da soma e da lista, ajuste manual continua', async () => {
    const mb = await novoMotoboy('Fixo antigo', 'fixo')
    const p = await pedido('PF-1', mb)
    await poolSuper.query(
      `insert into public.motoboy_lancamentos (loja_id, motoboy_id, data, tipo, pedido_id, valor_centavos, descricao)
       values ($1, $2, $3, 'ajuste', $4, -700, 'Entrega PF-1 desfeita: o pedido saiu de Entregue')`,
      [loja, mb, hoje, p])
    await poolSuper.query(
      `insert into public.motoboy_lancamentos (loja_id, motoboy_id, data, tipo, valor_centavos, descricao)
       values ($1, $2, $3, 'ajuste', -300, 'Desconto combinado')`, [loja, mb, hoje])
    const l = await linha(mb, hoje, hoje)
    expect(l).toMatchObject({ ajustes_centavos: -300, total_centavos: 4700 })
    expect(l.lancamentos.map((x: { descricao: string | null }) => x.descricao)).not.toContain(
      'Entrega PF-1 desfeita: o pedido saiu de Entregue')
    const conta = await chamar('GET', `/v1/contas-pagar/acertos/conta?de=${hoje}&ate=${hoje}`)
    const m = conta.corpo.motoboys.find((x: { lojas: { motoboy_id: string }[] }) => x.lojas[0]!.motoboy_id === mb)
    expect(m.total_centavos).toBe(4700)
  })
})
