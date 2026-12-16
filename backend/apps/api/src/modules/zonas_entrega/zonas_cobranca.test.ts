// A loja escolhe como a entrega é cobrada (kenji-l7-bairro-raio): pelo bairro (padrão, o bairro vence a
// área) ou pela distância (raio e polígono vencem o bairro). Prova pela api real: a escolha, o resolver
// nos dois modos, a loja só com bairro sem mudança e as permissões. Sem banco, pula.
import type { InjectOptions } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  bancoAcessivel,
  criarConta,
  criarLoja,
  criarMembro,
  criarUsuario,
  fecharPools,
  limpar,
  novoCenario,
  poolApi,
  poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { zonasEntregaRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[zonas_cobranca] banco inacessivel: integracao PULADA.')

// 0,009 grau de latitude vale cerca de 1 km.
const KM = 0.009
const centro = { lat: -23.55, lng: -46.63 }

d('zonas_entrega: como a loja cobra a entrega', () => {
  const cenario = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let lojaMista = ''
  let lojaBairros = ''
  let dono = ''
  let atendente = ''

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
  const chamar = async (user: string, loja: string, metodo: NonNullable<InjectOptions['method']>, url: string, corpo?: unknown): Promise<{ status: number; corpo: any }> => {
    const res = await app.inject({
      method: metodo,
      url: `/v1/zonas${url}`,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      ...(corpo === undefined ? {} : { payload: corpo as object }),
    })
    return { status: res.statusCode, corpo: res.body ? res.json() : null }
  }

  beforeAll(async () => {
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado',
      SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173',
      RATE_LIMIT_MAX: '100000',
    })
    dono = await criarUsuario(cenario)
    atendente = await criarUsuario(cenario)
    const conta = await criarConta(cenario, dono)
    lojaMista = await criarLoja(conta)
    lojaBairros = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    await criarMembro(conta, atendente, 'atendente', lojaMista)
    app = await construirApp({
      env, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'zonas', plugin: zonasEntregaRoutes }],
    })
    await app.ready()
    // Loja mista: bairro Moema (R$ 7) dentro de um raio de 4 km (R$ 11).
    for (const corpo of [
      { tipo: 'bairro', nome: 'Moema', bairro: 'Moema', taxa_cliente_centavos: 700, valor_motoboy_centavos: 300 },
      { tipo: 'raio', nome: 'Raio 4 km', centro, metros: 4000, taxa_cliente_centavos: 1100, valor_motoboy_centavos: 500 },
    ]) {
      expect((await chamar(dono, lojaMista, 'POST', '', corpo)).status).toBe(201)
    }
    // Loja só com bairro.
    const b = await chamar(dono, lojaBairros, 'POST', '', { tipo: 'bairro', nome: 'Centro', bairro: 'Centro', taxa_cliente_centavos: 500, valor_motoboy_centavos: 200 })
    expect(b.status).toBe(201)
  })
  afterAll(async () => {
    await app.close()
    await limpar(cenario)
    await fecharPools()
  })

  const dentroDoRaio = { bairro: 'Moema', lat: centro.lat + 1 * KM, lng: centro.lng }

  it('o padrão é cobrar pelo bairro, como antes', async () => {
    expect((await chamar(dono, lojaMista, 'GET', '/cobranca')).corpo).toEqual({ modo: 'bairro' })
    const r = await chamar(dono, lojaMista, 'POST', '/resolver', dentroDoRaio)
    expect(r.corpo).toMatchObject({ fora_da_area: false, nome: 'Moema', taxa_cliente_centavos: 700 })
  })

  it('escolha bairro: o bairro cadastrado vence o raio mesmo com o ponto dentro dele', async () => {
    expect((await chamar(dono, lojaMista, 'PUT', '/cobranca', { modo: 'bairro' })).corpo).toEqual({ modo: 'bairro' })
    const r = await chamar(dono, lojaMista, 'POST', '/resolver', dentroDoRaio)
    expect(r.corpo).toMatchObject({ nome: 'Moema', taxa_cliente_centavos: 700 })
  })

  it('escolha distância: o raio vence o bairro; fora de todo raio, o bairro ainda vale', async () => {
    expect((await chamar(dono, lojaMista, 'PUT', '/cobranca', { modo: 'distancia' })).corpo).toEqual({ modo: 'distancia' })
    expect((await chamar(dono, lojaMista, 'GET', '/cobranca')).corpo).toEqual({ modo: 'distancia' })
    const dentro = await chamar(dono, lojaMista, 'POST', '/resolver', dentroDoRaio)
    expect(dentro.corpo).toMatchObject({ fora_da_area: false, nome: 'Raio 4 km', taxa_cliente_centavos: 1100 })
    const longe = await chamar(dono, lojaMista, 'POST', '/resolver', { bairro: 'Moema', lat: centro.lat + 9 * KM, lng: centro.lng })
    expect(longe.corpo).toMatchObject({ fora_da_area: false, nome: 'Moema', taxa_cliente_centavos: 700 })
  })

  it('a escolha é por loja: a outra loja da conta continua no padrão', async () => {
    expect((await chamar(dono, lojaBairros, 'GET', '/cobranca')).corpo).toEqual({ modo: 'bairro' })
  })

  it('loja só com bairro resolve igual nos dois modos', async () => {
    const antes = await chamar(dono, lojaBairros, 'POST', '/resolver', { bairro: 'Centro' })
    expect(antes.corpo).toMatchObject({ nome: 'Centro', taxa_cliente_centavos: 500 })
    expect((await chamar(dono, lojaBairros, 'PUT', '/cobranca', { modo: 'distancia' })).status).toBe(200)
    const depois = await chamar(dono, lojaBairros, 'POST', '/resolver', { bairro: 'Centro' })
    expect(depois.corpo).toEqual(antes.corpo)
    const fora = await chamar(dono, lojaBairros, 'POST', '/resolver', { bairro: 'Outro' })
    expect(fora.corpo).toEqual({ fora_da_area: true })
  })

  it('atendente lê a escolha mas não muda (403); modo inválido é recusado (400)', async () => {
    expect((await chamar(atendente, lojaMista, 'GET', '/cobranca')).status).toBe(200)
    expect((await chamar(atendente, lojaMista, 'PUT', '/cobranca', { modo: 'bairro' })).status).toBe(403)
    expect((await chamar(dono, lojaMista, 'PUT', '/cobranca', { modo: 'raio' })).status).toBe(400)
  })

  it('o banco recusa valor fora de bairro ou distância', async () => {
    await expect(poolSuper.query(`update public.lojas set zona_cobranca = 'x' where id = $1`, [lojaMista])).rejects.toThrow()
  })
})
