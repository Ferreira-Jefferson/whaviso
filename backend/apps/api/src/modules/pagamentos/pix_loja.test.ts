// Verificação da fase 1 (etapa Pix das personas): cadastro, troca e uso da chave Pix por loja.
// Cobre o que o dono vê: o cliente recebe o BR Code da chave ATUAL da loja do pedido, e uma loja
// nunca mostra nem usa a chave da outra, mesmo com as duas na mesma conta.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { Writable } from 'node:stream'
import { randomUUID } from 'node:crypto'
import { criarLogger } from '@whaviso/shared/logger'
import { validarBrCode } from '@whaviso/shared/pix'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarCripto } from './cripto'
import { criarRotasPagamentos } from './routes'

const MASTER_KEY = 'master-key-de-teste-pix-loja-0123456789abcdef'
const cripto = criarCripto(MASTER_KEY)
const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  MASTER_KEY,
  RATE_LIMIT_DESLIGADO: 'true',
})

const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[pagamentos/pix_loja] banco inacessivel: integracao PULADA.')

const CHAVE_A = '11111111-1111-4111-8111-111111111111'
const CHAVE_B = '22222222-2222-4222-8222-222222222222'
const CHAVE_NOVA = '33333333-3333-4333-8333-333333333333'

d('Pix por loja: cadastro, troca e isolamento (patricia e kenji)', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, lojaA: string, lojaB: string
  let linhasLog = ''
  let cobrancaDaB = ''

  const h = (loja: string) => ({ authorization: `Bearer ${dono}`, 'x-loja-id': loja })
  const putPix = (loja: string, chave: string, titular: string, cidade = 'São Paulo') =>
    app.inject({ method: 'PUT', url: '/v1/pagamentos/pix', headers: h(loja), payload: { tipo: 'aleatoria', chave, titular, cidade } })
  const getPix = (loja: string) => app.inject({ method: 'GET', url: '/v1/pagamentos/pix', headers: h(loja) })
  const cobrar = (loja: string, pedido: string) =>
    app.inject({ method: 'POST', url: `/v1/pagamentos/pedidos/${pedido}`, headers: h(loja), payload: {} })
  async function pedido(loja: string, total = 5000): Promise<string> {
    const id = randomUUID()
    await poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, subtotal_centavos, taxa_entrega_centavos, total_centavos)
       values ($1,$2,$3,'novo',$4,0,$4)`,
      [id, loja, 'X' + id.slice(0, 6).toUpperCase(), total],
    )
    return id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    lojaA = await criarLoja(conta)
    lojaB = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null) // dono da conta: acesso às duas lojas
    const destino = new Writable({ write(c: Buffer, _e, cb) { linhasLog += c.toString(); cb() } })
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('pix-loja', 'info', destino),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'pagamentos', plugin: criarRotasPagamentos({ cripto }) }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    for (const l of [lojaA, lojaB]) {
      await poolSuper.query('delete from public.pagamentos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('sem chave: o estado diz que não há chave e a cobrança é recusada com mensagem clara', async () => {
    const g = await getPix(lojaA)
    expect(g.statusCode).toBe(200)
    expect(g.json().pix).toBeNull()
    const c = await cobrar(lojaA, await pedido(lojaA))
    expect(c.statusCode).toBe(422)
    expect(c.json().error.code).toBe('pix_nao_configurado')
  })

  it('cria a chave: o cliente recebe um BR Code válido com a chave, o titular e o valor do pedido', async () => {
    expect((await putPix(lojaA, CHAVE_A, 'Doces da Patricia')).statusCode).toBe(200)
    const c = await cobrar(lojaA, await pedido(lojaA, 8450))
    expect(c.statusCode).toBe(201)
    const pag = c.json()
    expect(validarBrCode(pag.br_code)).toBe(true)
    expect(pag.br_code).toContain(CHAVE_A)
    expect(pag.br_code).toContain('84.50')
    expect(pag.br_code.toUpperCase()).toContain('DOCES DA PATRICIA')
  })

  it('troca a chave: a cobrança nova usa a chave nova e nunca a antiga; o estado mostra só os 4 últimos', async () => {
    const pedidoNovo = await pedido(lojaA)
    expect((await putPix(lojaA, CHAVE_NOVA, 'Patricia Confeitaria', 'Campinas')).statusCode).toBe(200)
    const g = (await getPix(lojaA)).json().pix
    expect(g.ultimos4).toBe(CHAVE_NOVA.slice(-4))
    expect(g.titular).toBe('Patricia Confeitaria')
    expect(g.cidade).toBe('Campinas')
    const c = await cobrar(lojaA, pedidoNovo)
    expect(c.statusCode).toBe(201)
    expect(c.json().br_code).toContain(CHAVE_NOVA)
    expect(c.json().br_code).not.toContain(CHAVE_A)
    const { rows } = await poolSuper.query('select count(*)::int as n from public.loja_pix where loja_id = $1', [lojaA])
    expect(rows[0].n).toBe(1) // trocar substitui, não duplica
  })

  it('cada loja usa a chave da sua loja e nunca mostra a da outra (2 lojas, mesma conta)', async () => {
    expect((await putPix(lojaB, CHAVE_B, 'Loja B Hamburgueria', 'Santos')).statusCode).toBe(200)

    const pa = await pedido(lojaA)
    const pb = await pedido(lojaB)
    const ca = (await cobrar(lojaA, pa)).json()
    const cb = (await cobrar(lojaB, pb)).json()
    cobrancaDaB = cb.id
    expect(ca.br_code).toContain(CHAVE_NOVA)
    expect(ca.br_code).not.toContain(CHAVE_B)
    expect(cb.br_code).toContain(CHAVE_B)
    expect(cb.br_code).not.toContain(CHAVE_NOVA)
    expect(cb.br_code).not.toContain(CHAVE_A)

    const ga = await getPix(lojaA)
    const gb = await getPix(lojaB)
    expect(ga.json().pix.loja_id).toBe(lojaA)
    expect(gb.json().pix.loja_id).toBe(lojaB)
    expect(ga.body).not.toContain(CHAVE_B)
    expect(gb.body).not.toContain(CHAVE_NOVA)
    expect(gb.json().pix.titular).toBe('Loja B Hamburgueria')
  })

  it('trocar a chave da loja B não mexe na da loja A, e a loja A não lê a cobrança da loja B', async () => {
    await putPix(lojaB, CHAVE_A, 'Loja B Hamburgueria')
    expect((await getPix(lojaA)).json().pix.ultimos4).toBe(CHAVE_NOVA.slice(-4))
    // Cobrança da B lida com a loja A ativa: 404 (o limite da rota de cobrança é de 5 por minuto).
    const cruzada = await app.inject({ method: 'GET', url: `/v1/pagamentos/${cobrancaDaB}`, headers: h(lojaA) })
    expect(cruzada.statusCode).toBe(404)
  })

  it('a chave nunca vai para o log (cadastro, troca e cobrança)', () => {
    for (const chave of [CHAVE_A, CHAVE_B, CHAVE_NOVA]) expect(linhasLog).not.toContain(chave)
  })
})
