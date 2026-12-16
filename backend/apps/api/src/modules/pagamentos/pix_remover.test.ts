// Remover a chave Pix da loja (patricia-l7-apagar-pix): só o dono remove, a linha NÃO some (SEC-030),
// sem chave a loja não gera cobrança, a loja pode cadastrar outra, e o log nunca mostra a chave.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { Writable } from 'node:stream'
import { randomUUID } from 'node:crypto'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarCripto } from './cripto'
import { criarRotasPagamentos } from './routes'

const MASTER_KEY = 'master-key-de-teste-pix-remover-0123456789abcdef'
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
if (!online) console.warn('[pagamentos/pix_remover] banco inacessivel: integracao PULADA.')

const CHAVE = '44444444-4444-4444-8444-444444444444'
const CHAVE_NOVA = '55555555-5555-4555-8555-555555555555'
const TITULAR = 'Titular Secreto da Silva'

d('Remover chave Pix da loja', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string, gerente: string, loja: string
  let linhasLog = ''

  const h = (user: string) => ({ authorization: `Bearer ${user}`, 'x-loja-id': loja })
  const putPix = (chave: string) =>
    app.inject({ method: 'PUT', url: '/v1/pagamentos/pix', headers: h(dono), payload: { tipo: 'aleatoria', chave, titular: TITULAR, cidade: 'Recife' } })
  const getPix = (user: string) => app.inject({ method: 'GET', url: '/v1/pagamentos/pix', headers: h(user) })
  const remover = (user: string) => app.inject({ method: 'DELETE', url: '/v1/pagamentos/pix', headers: h(user) })
  const cobrar = async () => {
    const id = randomUUID()
    await poolSuper.query(
      `insert into public.pedidos (id, loja_id, codigo, status, subtotal_centavos, taxa_entrega_centavos, total_centavos)
       values ($1,$2,$3,'novo',3000,0,3000)`,
      [id, loja, 'R' + id.slice(0, 6).toUpperCase()],
    )
    return app.inject({ method: 'POST', url: `/v1/pagamentos/pedidos/${id}`, headers: h(dono), payload: {} })
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    gerente = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    await criarMembro(conta, gerente, 'gerente', loja)
    const destino = new Writable({ write(c: Buffer, _e, cb) { linhasLog += c.toString(); cb() } })
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('pix-remover', 'info', destino),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'pagamentos', plugin: criarRotasPagamentos({ cripto }) }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.pagamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.pedidos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('sem chave cadastrada, remover devolve 422 pix_nao_configurado', async () => {
    const r = await remover(dono)
    expect(r.statusCode).toBe(422)
    expect(r.json().error.code).toBe('pix_nao_configurado')
  })

  it('a gerente vê a chave mas não remove (403) e a chave continua ativa', async () => {
    expect((await putPix(CHAVE)).statusCode).toBe(200)
    expect((await remover(gerente)).statusCode).toBe(403)
    expect((await getPix(gerente)).json().pix).not.toBeNull()
  })

  it('o dono remove: pix vira null, a linha fica com quem removeu e quando, sem DELETE', async () => {
    const r = await remover(dono)
    expect(r.statusCode).toBe(200)
    expect(r.json().pix).toBeNull()
    expect((await getPix(dono)).json().pix).toBeNull()
    const { rows } = await poolSuper.query(
      'select removida_em, removida_por from public.loja_pix where loja_id = $1',
      [loja],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].removida_em).not.toBeNull()
    expect(rows[0].removida_por).toBe(dono)
  })

  it('sem chave ativa a cobrança Pix é recusada, e remover de novo também', async () => {
    const c = await cobrar()
    expect(c.statusCode).toBe(422)
    expect(c.json().error.code).toBe('pix_nao_configurado')
    expect((await remover(dono)).statusCode).toBe(422)
  })

  it('a loja cadastra outra chave: volta a cobrar com a nova e limpa a marca de removida', async () => {
    expect((await putPix(CHAVE_NOVA)).statusCode).toBe(200)
    const g = (await getPix(dono)).json().pix
    expect(g.ultimos4).toBe(CHAVE_NOVA.slice(-4))
    const c = await cobrar()
    expect(c.statusCode).toBe(201)
    expect(c.json().br_code).toContain(CHAVE_NOVA)
    expect(c.json().br_code).not.toContain(CHAVE)
    const { rows } = await poolSuper.query('select removida_em, removida_por from public.loja_pix where loja_id = $1', [loja])
    expect(rows[0].removida_em).toBeNull()
    expect(rows[0].removida_por).toBeNull()
  })

  it('o log não traz a chave, o titular nem a cifra', () => {
    expect(linhasLog).toContain('pix_removido')
    expect(linhasLog).not.toContain(CHAVE)
    expect(linhasLog).not.toContain(CHAVE_NOVA)
    expect(linhasLog).not.toContain(TITULAR)
  })
})
