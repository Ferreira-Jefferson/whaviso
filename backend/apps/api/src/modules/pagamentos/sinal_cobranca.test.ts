// Cobrança Pix da encomenda: o sinal é opcional (a loja escolhe) e, quando a loja pede, o Pix cobra o
// valor do sinal. Cobre o cálculo (puro) e a rota (banco), incluindo o sinal que vira "recebido".
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarCripto } from './cripto'
import { criarRotasPagamentos } from './routes'
import { calcularSinalCentavos, valorDaCobranca } from './sinal'

describe('calcularSinalCentavos', () => {
  it('arredonda para o centavo mais próximo, metade sobe', () => {
    expect(calcularSinalCentavos(15000, 50)).toBe(7500)
    expect(calcularSinalCentavos(10001, 50)).toBe(5001) // 5000,5 sobe
    expect(calcularSinalCentavos(9999, 30)).toBe(3000) // 2999,7
    expect(calcularSinalCentavos(10003, 33)).toBe(3301) // 3300,99
  })
  it('sem percentual, ou 0, a loja não pede sinal', () => {
    expect(calcularSinalCentavos(15000, null)).toBe(0)
    expect(calcularSinalCentavos(15000, 0)).toBe(0)
  })
  it('100% cobra o total e nunca passa dele', () => {
    expect(calcularSinalCentavos(15000, 100)).toBe(15000)
  })
})

describe('valorDaCobranca', () => {
  const base = { totalCentavos: 20000, sinalRegistradoCentavos: 0, pagoOnlineCentavos: 0, encomenda: true, percentualSinal: 50, modo: 'automatico' as const }
  it('encomenda de loja que pede sinal cobra o sinal', () => {
    expect(valorDaCobranca(base)).toEqual({ valor: 10000, tipo: 'sinal' })
  })
  it('loja que não pede sinal cobra o total', () => {
    expect(valorDaCobranca({ ...base, percentualSinal: null })).toEqual({ valor: 20000, tipo: 'total' })
  })
  it('modo total cobra o total mesmo com sinal na loja', () => {
    expect(valorDaCobranca({ ...base, modo: 'total' })).toEqual({ valor: 20000, tipo: 'total' })
  })
  it('pedido comum (sem data de entrega) cobra o total', () => {
    expect(valorDaCobranca({ ...base, encomenda: false })).toEqual({ valor: 20000, tipo: 'total' })
  })
  it('com o sinal já recebido, cobra só o restante', () => {
    expect(valorDaCobranca({ ...base, pagoOnlineCentavos: 10000, sinalRegistradoCentavos: 10000 })).toEqual({ valor: 10000, tipo: 'total' })
  })
  it('sinal parcial já recebido: cobra o que falta do sinal', () => {
    expect(valorDaCobranca({ ...base, sinalRegistradoCentavos: 4000 })).toEqual({ valor: 6000, tipo: 'sinal' })
  })
  it('pedido todo pago não cobra nada', () => {
    expect(valorDaCobranca({ ...base, pagoOnlineCentavos: 20000 }).valor).toBe(0)
  })
})

const MASTER_KEY = 'master-key-de-teste-sinal-cobranca-0123456789abcdef'
const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  MASTER_KEY,
  RATE_LIMIT_DESLIGADO: 'true',
})
const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[pagamentos/sinal_cobranca] banco inacessivel: integracao PULADA.')

d('cobrança Pix da encomenda (rota)', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, loja: string

  let ip = 0
  const h = () => ({ authorization: `Bearer ${dono}`, 'x-loja-id': loja })
  const chamar = async (metodo: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) => {
    // O limite por rota (5/min) é por IP: cada chamada de teste vem de um IP próprio.
    const r = await app.inject({ method: metodo, url: `/v1/pagamentos${url}`, headers: h(), payload: payload as object | undefined, remoteAddress: `10.0.0.${++ip}` })
    return r
  }

  async function pedido(total: number, encomenda: boolean, sinal = 0): Promise<string> {
    const id = randomUUID()
    await poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, subtotal_centavos, taxa_entrega_centavos, total_centavos,
                                   agendado_para, sinal_centavos)
       values ($1,$2,$3,'novo',$4,0,$4, case when $6::boolean then now() + interval '3 days' end, $5)`,
      [id, loja, 'S' + id.slice(0, 6).toUpperCase(), total, sinal, encomenda],
    )
    return id
  }
  const definirPercentual = (pct: number | null) =>
    poolSuper.query(
      `insert into public.agendamento_config (loja_id, sinal_percentual) values ($1, $2)
       on conflict (loja_id) do update set sinal_percentual = excluded.sinal_percentual`,
      [loja, pct],
    )
  const sinalDoPedido = async (id: string) =>
    (await poolSuper.query<{ sinal_centavos: number }>('select sinal_centavos from public.pedidos where id = $1', [id])).rows[0]!.sinal_centavos

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'pagamentos', plugin: criarRotasPagamentos({ cripto: criarCripto(MASTER_KEY) }) }],
    })
    await app.ready()
    const put = await chamar('PUT', '/pix', { tipo: 'aleatoria', chave: '55555555-5555-4555-8555-555555555555', titular: 'Patricia', cidade: 'Campinas' })
    expect(put.statusCode).toBe(200)
  })

  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.pagamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.pedidos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.agendamento_config where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('loja que pede 50%: o Pix da encomenda cobra o sinal, e o pagamento vira sinal recebido (uma vez)', async () => {
    await definirPercentual(50)
    const enc = await pedido(15001, true)
    const c = await chamar('POST', `/pedidos/${enc}`, {})
    expect(c.statusCode).toBe(201)
    expect(c.json().valor_centavos).toBe(7501) // 7500,5 sobe

    const conc = await chamar('POST', `/${c.json().id}/conciliar`, {})
    expect(conc.json().status).toBe('pago')
    expect(await sinalDoPedido(enc)).toBe(7501)
    // Conciliar de novo é no-op: não soma o sinal outra vez.
    await chamar('POST', `/${c.json().id}/conciliar`, {})
    expect(await sinalDoPedido(enc)).toBe(7501)

    // Cobrar de novo, agora o restante (o sinal já entrou).
    const resto = await chamar('POST', `/pedidos/${enc}`, {})
    expect(resto.json().valor_centavos).toBe(7500)
    await chamar('POST', `/${resto.json().id}/conciliar`, {})
    expect(await sinalDoPedido(enc)).toBe(15001)
    const fim = await chamar('POST', `/pedidos/${enc}`, {})
    expect(fim.statusCode).toBe(422)
    expect(fim.json().error.code).toBe('pedido_ja_pago')
  })

  it('loja que não pede sinal: cobra o total quando o dono quer cobrar', async () => {
    await definirPercentual(null)
    const enc = await pedido(15000, true)
    const c = await chamar('POST', `/pedidos/${enc}`, {})
    expect(c.statusCode).toBe(201)
    expect(c.json().valor_centavos).toBe(15000)
  })

  it('modo total cobra o total mesmo com sinal na loja; trocar o modo troca a cobrança pendente', async () => {
    await definirPercentual(30)
    const enc = await pedido(10000, true)
    const sinal = (await chamar('POST', `/pedidos/${enc}`, {})).json()
    expect(sinal.valor_centavos).toBe(3000)
    const repetida = (await chamar('POST', `/pedidos/${enc}`, {})).json()
    expect(repetida.id).toBe(sinal.id) // mesmo valor: reusa

    const total = await chamar('POST', `/pedidos/${enc}`, { modo: 'total' })
    expect(total.json().valor_centavos).toBe(10000)
    expect(total.json().id).not.toBe(sinal.id)
    const antiga = (await chamar('GET', `/${sinal.id}`)).json()
    expect(antiga.status).toBe('cancelado')
  })

  it('pedido comum com percentual na loja cobra o total', async () => {
    await definirPercentual(50)
    const ped = await pedido(8000, false)
    const c = await chamar('POST', `/pedidos/${ped}`, {})
    expect(c.json().valor_centavos).toBe(8000)
    await chamar('POST', `/${c.json().id}/conciliar`, {})
    expect(await sinalDoPedido(ped)).toBe(0) // sinal só existe em encomenda
  })

  it('sinal já registrado à mão entra na conta: cobra só o que falta do sinal', async () => {
    await definirPercentual(50)
    const enc = await pedido(20000, true, 4000)
    const c = await chamar('POST', `/pedidos/${enc}`, {})
    expect(c.json().valor_centavos).toBe(6000)
  })
})
