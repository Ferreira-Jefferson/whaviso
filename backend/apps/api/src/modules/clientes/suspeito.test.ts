// Integração da marca "cliente suspeito" (PATCH /v1/clientes/:id) contra o Postgres local.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { Writable } from 'node:stream'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarClientesRoutes } from './routes'
import { criarCifra } from './cripto'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})
const cifra = criarCifra('master-key-de-teste-suspeito-0123456789')
const MOTIVO = 'Mandou comprovante de Pix de outro dia'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('cliente suspeito (integracao)', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, convidado: string, donoB: string
  let loja: string, lojaB: string, clienteId: string

  const chamar = (user: string, lojaId: string, metodo: 'GET' | 'POST' | 'PATCH', url: string, payload?: unknown) =>
    app.inject({
      method: metodo,
      url: `/v1/clientes${url}`,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': lojaId },
      payload: payload as object | undefined,
    })

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    convidado = await criarUsuario(cen)
    donoB = await criarUsuario(cen)
    const contaA = await criarConta(cen, dono)
    const contaB = await criarConta(cen, donoB)
    loja = await criarLoja(contaA)
    lojaB = await criarLoja(contaB)
    await criarMembro(contaA, dono, 'dono', null)
    await criarMembro(contaA, convidado, 'convidado', loja)
    await criarMembro(contaB, donoB, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('suspeito-teste', 'info', new Writable({ write: (_c, _e, cb) => cb() })),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'clientes', plugin: criarClientesRoutes(cifra) }],
    })
    await app.ready()
    const r = await chamar(dono, loja, 'POST', '', { telefone: '(11) 98888-4321', nome: 'Carlos' })
    clienteId = r.json().id
  })

  afterAll(async () => {
    await app.close()
    for (const l of [loja, lojaB]) await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('cliente novo nasce sem marca', async () => {
    const r = await chamar(dono, loja, 'GET', `/${clienteId}`)
    expect(r.json()).toMatchObject({ suspeito: false, suspeito_motivo: null, suspeito_em: null })
  })

  it('marca com motivo, grava quem e quando, aparece na ficha e na lista', async () => {
    const r = await chamar(dono, loja, 'PATCH', `/${clienteId}`, { suspeito: true, suspeito_motivo: `  ${MOTIVO}  ` })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ suspeito: true, suspeito_motivo: MOTIVO })
    expect(r.json().suspeito_em).toMatch(/Z$/)
    const { rows } = await poolSuper.query('select suspeito_por from public.clientes where id = $1', [clienteId])
    expect(rows[0].suspeito_por).toBe(dono)
    const ficha = (await chamar(dono, loja, 'GET', `/${clienteId}`)).json()
    expect(ficha).toMatchObject({ suspeito: true, suspeito_motivo: MOTIVO })
    const lista = (await chamar(dono, loja, 'GET', '')).json()
    expect(lista.itens.find((i: { id: string }) => i.id === clienteId)).toMatchObject({ suspeito: true })
  })

  it('evento de auditoria leva só o user_id, nunca o motivo', async () => {
    const { rows } = await poolSuper.query(
      `select detalhes::text as t from public.eventos where entidade_id = $1 and tipo = 'cliente.suspeito_marcado'`,
      [clienteId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].t).toContain(dono)
    expect(rows[0].t).not.toContain('comprovante')
  })

  it('troca só o motivo de quem já está marcado, sem mudar o em', async () => {
    const antes = (await chamar(dono, loja, 'GET', `/${clienteId}`)).json()
    const r = await chamar(dono, loja, 'PATCH', `/${clienteId}`, { suspeito_motivo: 'Endereço de outra pessoa' })
    expect(r.json()).toMatchObject({ suspeito: true, suspeito_motivo: 'Endereço de outra pessoa', suspeito_em: antes.suspeito_em })
  })

  it('recusa motivo com mais de 280 caracteres', async () => {
    const r = await chamar(dono, loja, 'PATCH', `/${clienteId}`, { suspeito: true, suspeito_motivo: 'x'.repeat(281) })
    expect(r.statusCode).toBe(400)
  })

  it('convidado não marca (clientes:gerir) e a outra loja não enxerga o cliente', async () => {
    expect((await chamar(convidado, loja, 'PATCH', `/${clienteId}`, { suspeito: false })).statusCode).toBe(403)
    expect((await chamar(donoB, lojaB, 'PATCH', `/${clienteId}`, { suspeito: true })).statusCode).toBe(404)
  })

  it('desmarca: zera motivo, em e por, e grava o evento', async () => {
    const r = await chamar(dono, loja, 'PATCH', `/${clienteId}`, { suspeito: false })
    expect(r.json()).toMatchObject({ suspeito: false, suspeito_motivo: null, suspeito_em: null })
    const { rows } = await poolSuper.query('select suspeito_por from public.clientes where id = $1', [clienteId])
    expect(rows[0].suspeito_por).toBeNull()
    const ev = await poolSuper.query(
      `select 1 from public.eventos where entidade_id = $1 and tipo = 'cliente.suspeito_desmarcado'`,
      [clienteId],
    )
    expect(ev.rowCount).toBe(1)
  })

  it('motivo sem marca vira 422', async () => {
    const r = await chamar(dono, loja, 'PATCH', `/${clienteId}`, { suspeito_motivo: 'x' })
    expect(r.statusCode).toBe(422)
    expect(r.json().error.code).toBe('cliente_nao_suspeito')
  })
})
