// Verificação da fase 1 (patricia): encomenda com sinal pago por Pix, com pagamento SIMULADO
// (a conciliação marca o Pix como pago; nenhum Pix real é feito). Prova o estado do pagamento.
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

const MASTER_KEY = 'master-key-de-teste-pix-sinal-0123456789abcdef'
const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  MASTER_KEY,
  RATE_LIMIT_DESLIGADO: 'true',
})
const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[pagamentos/pix_sinal] banco inacessivel: integracao PULADA.')

d('encomenda com sinal pago por Pix (pagamento simulado)', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, loja: string

  const h = () => ({ authorization: `Bearer ${dono}`, 'x-loja-id': loja })
  const chamar = (metodo: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) =>
    app.inject({ method: metodo, url: `/v1/pagamentos${url}`, headers: h(), payload: payload as object | undefined })

  async function encomenda(total: number, sinal: number): Promise<string> {
    const id = randomUUID()
    await poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, subtotal_centavos, taxa_entrega_centavos, total_centavos,
                                   agendado_para, sinal_centavos)
       values ($1,$2,$3,'novo',$4,0,$4, now() + interval '3 days', $5)`,
      [id, loja, 'E' + id.slice(0, 6).toUpperCase(), total, sinal],
    )
    return id
  }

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
    const put = await chamar('PUT', '/pix', { tipo: 'aleatoria', chave: '44444444-4444-4444-8444-444444444444', titular: 'Patricia', cidade: 'Campinas' })
    expect(put.statusCode).toBe(200)
  })

  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.pagamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.pedidos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('a encomenda aceita cobrança Pix, a conciliação simulada marca como paga e repetir é no-op', async () => {
    const enc = await encomenda(15000, 7500)
    const c = await chamar('POST', `/pedidos/${enc}`, {})
    expect(c.statusCode).toBe(201)
    const pag = c.json()
    expect(pag.status).toBe('pendente')

    const conc = await chamar('POST', `/${pag.id}/conciliar`, {})
    expect(conc.statusCode).toBe(200)
    expect(conc.json().status).toBe('pago')
    expect(conc.json().pago_em).not.toBeNull()

    const deNovo = await chamar('POST', `/${pag.id}/conciliar`, {})
    expect(deNovo.statusCode).toBe(200)
    expect(deNovo.json().pago_em).toBe(conc.json().pago_em)

    const lista = (await chamar('GET', `/?pedido_id=${enc}&status=pago`)).json()
    expect(lista.pagamentos).toHaveLength(1)
  })

  it('sinal pago não pode ser cancelado (o dinheiro entrou)', async () => {
    const enc = await encomenda(10000, 5000)
    const pag = (await chamar('POST', `/pedidos/${enc}`, {})).json()
    await chamar('POST', `/${pag.id}/conciliar`, {})
    const cancel = await chamar('POST', `/${pag.id}/cancelar`, {})
    expect(cancel.statusCode).toBe(409)
  })
})
