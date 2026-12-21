// Consulta de CEP: normalização, resposta do ViaCEP, CEP inexistente e provedor fora do ar. Sem rede real.
import { describe, expect, it } from 'vitest'
import Fastify from 'fastify'
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod'
import { tratadorDeErros } from '../../shared/http_errors'
import { autenticarPlugin } from '../../shared/auth'
import { verificadorFake } from '../../../test/app'
import { criarCepRoutes } from './routes'
import { consultarCep, normalizarCep } from './service'

const dnsPublico = async () => ['200.100.50.25']
const json = (corpo: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch

describe('normalizarCep', () => {
  it('aceita com ou sem hífen e barra o resto', () => {
    expect(normalizarCep('01310-100')).toBe('01310100')
    expect(normalizarCep('01310100')).toBe('01310100')
    expect(normalizarCep('0131010')).toBeNull()
    expect(normalizarCep('abc')).toBeNull()
  })
})

describe('consultarCep', () => {
  it('devolve rua, bairro, cidade e UF', async () => {
    const r = await consultarCep('01310100', {
      resolverDns: dnsPublico,
      fetchImpl: json({ cep: '01310-100', logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'sp' }),
    })
    expect(r).toEqual({ logradouro: 'Avenida Paulista', bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP' })
  })

  it('CEP que o ViaCEP não conhece vira null', async () => {
    expect(await consultarCep('99999999', { resolverDns: dnsPublico, fetchImpl: json({ erro: true }) })).toBeNull()
    expect(await consultarCep('99999999', { resolverDns: dnsPublico, fetchImpl: json({ erro: 'true' }) })).toBeNull()
  })

  it('só chama o host da allowlist, em HTTPS', async () => {
    let url = ''
    const fetchImpl = (async (u: URL | string) => {
      url = String(u)
      return new Response(JSON.stringify({ erro: true }))
    }) as unknown as typeof fetch
    await consultarCep('01310100', { resolverDns: dnsPublico, fetchImpl })
    expect(url).toBe('https://viacep.com.br/ws/01310100/json/')
  })

  it('host que resolve para rede privada é barrado', async () => {
    await expect(
      consultarCep('01310100', { resolverDns: async () => ['10.0.0.5'], fetchImpl: json({}) }),
    ).rejects.toThrow()
  })
})

describe('GET /cep/:cep', () => {
  async function app(fetchImpl: typeof fetch) {
    const a = Fastify({ logger: false })
    a.setValidatorCompiler(validatorCompiler)
    a.setSerializerCompiler(serializerCompiler)
    a.setErrorHandler(tratadorDeErros)
    await a.register(autenticarPlugin, { verificador: verificadorFake })
    await a.register(criarCepRoutes({ fetchImpl, resolverDns: dnsPublico }), { prefix: '/cep' })
    return a
  }
  const h = { authorization: 'Bearer u1' }

  it('exige login', async () => {
    const a = await app(json({}))
    expect((await a.inject({ url: '/cep/01310100' })).statusCode).toBe(401)
  })

  it('devolve o endereço', async () => {
    const a = await app(json({ logradouro: 'Rua A', bairro: 'B', localidade: 'C', uf: 'RJ' }))
    const r = await a.inject({ url: '/cep/01310-100', headers: h })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ logradouro: 'Rua A', bairro: 'B', cidade: 'C', uf: 'RJ' })
  })

  it('CEP inexistente é 404 e provedor fora do ar é 422 cep_indisponivel', async () => {
    expect((await (await app(json({ erro: true }))).inject({ url: '/cep/99999999', headers: h })).statusCode).toBe(404)
    const fora = await (await app(json({}, 503))).inject({ url: '/cep/01310100', headers: h })
    expect(fora.statusCode).toBe(422)
    expect(fora.json().error.code).toBe('cep_indisponivel')
  })

  it('CEP mal formado é barrado antes de consultar', async () => {
    const a = await app(json({}))
    expect((await a.inject({ url: '/cep/123', headers: h })).statusCode).toBe(400)
  })
})
