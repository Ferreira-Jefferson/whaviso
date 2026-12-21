// Integracao do cadastro de template de campanha no console. Roda no Postgres local (banco por
// worker). Cobre: a operadora cadastra o template aprovado e a loja o ve ao criar a campanha;
// o escopo (membro de loja 403, suporte so le); validacoes e a troca do template ativo da chave.
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { verificadorFake } from '../../../test/app'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarOperador, criarUsuario, fecharPools,
  limpar, novoCenario, poolApi, poolSuper, type Cenario,
} from '../../../test/db'
import { randomUUID } from 'node:crypto'
import { criarPlataformaTemplatesRoutes } from './routes'
import { campanhasRoutes } from '../campanhas/routes'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  MASTER_KEY: 'master-key-de-teste-plataforma-templates-0123456789',
  RATE_LIMIT_DESLIGADO: 'true',
})

let disponivel = false
let app: Awaited<ReturnType<typeof construirApp>>
const cenarios: Cenario[] = []
const BASE = '/v1/plataforma-templates'

interface Fix { cenario: Cenario; lojaId: string; dono: string; operador: string; suporte: string }

async function seed(): Promise<Fix> {
  const cenario = novoCenario()
  const dono = await criarUsuario(cenario)
  const contaId = await criarConta(cenario, dono)
  const lojaId = await criarLoja(contaId)
  await criarMembro(contaId, dono, 'dono', null)
  const operador = await criarUsuario(cenario)
  await criarOperador(operador, 'operador')
  const suporte = await criarUsuario(cenario)
  await poolSuper.query(
    "insert into public.operadores (id, user_id, nome, papel) values ($1,$2,$3,'suporte')",
    [randomUUID(), suporte, 'Suporte de teste'],
  )
  cenarios.push(cenario)
  return { cenario, lojaId, dono, operador, suporte }
}

const auth = (u: string) => ({ authorization: `Bearer ${u}` })
const authLoja = (u: string, loja: string) => ({ ...auth(u), 'x-loja-id': loja })

beforeAll(async () => {
  disponivel = await bancoAcessivel()
  if (!disponivel) {
    console.warn('[plataforma_templates] banco indisponivel: testes de integracao pulados')
    return
  }
  app = await construirApp({
    env,
    pool: poolApi,
    logger: false,
    verificador: verificadorFake,
    modulos: [
      { prefixo: 'plataforma-templates', plugin: criarPlataformaTemplatesRoutes() },
      { prefixo: 'campanhas', plugin: campanhasRoutes },
    ],
  })
})
afterAll(async () => {
  await app?.close()
  await fecharPools()
})
afterEach(async () => {
  await poolSuper.query("delete from public.templates where chave like 'camp.l11d%'")
  for (const c of cenarios.splice(0)) await limpar(c)
})

const novo = (extra: object = {}) => ({
  chave: 'camp.l11d_promo',
  nome_meta: 'l11d_promo_dia',
  nome_legivel: 'Promoção do dia',
  categoria_meta: 'MARKETING',
  preco_envio_centavos: 38,
  texto: 'Oi, {{1}}! Hoje tem {{2}} com preço especial.',
  variaveis: ['cliente_nome', 'produto'],
  ...extra,
})

describe('plataforma_templates', () => {
  it('a operadora cadastra o template aprovado e a loja o ve ao criar a campanha', async () => {
    if (!disponivel) return
    const f = await seed()
    const r = await app.inject({
      method: 'POST', url: BASE, headers: auth(f.operador), payload: novo({ loja_id: f.lojaId }),
    })
    expect(r.statusCode, r.body).toBe(201)
    expect(r.json()).toMatchObject({
      loja_id: f.lojaId, chave: 'camp.l11d_promo', status_meta: 'aprovado', ativo: true,
      variaveis: ['cliente_nome', 'produto'],
    })

    const lojaVe = await app.inject({
      method: 'GET', url: '/v1/campanhas/templates', headers: authLoja(f.dono, f.lojaId),
    })
    expect(lojaVe.statusCode, lojaVe.body).toBe(200)
    const item = lojaVe.json().itens.find((t: { chave: string }) => t.chave === 'camp.l11d_promo')
    expect(item).toMatchObject({
      aprovado: true, variaveis: ['cliente_nome', 'produto'], nome: 'Promoção do dia', preco_envio_centavos: 38,
    })

    const lista = await app.inject({ method: 'GET', url: BASE, headers: auth(f.operador) })
    expect(lista.json().itens.map((t: { chave: string }) => t.chave)).toContain('camp.l11d_promo')
  })

  it('template pendente nao fica ativo, e rejeitar tira o aprovado de uso', async () => {
    if (!disponivel) return
    const f = await seed()
    const pend = await app.inject({
      method: 'POST', url: BASE, headers: auth(f.operador),
      payload: novo({ loja_id: f.lojaId, status_meta: 'pendente' }),
    })
    expect(pend.json()).toMatchObject({ status_meta: 'pendente', ativo: false })
    const ativar = await app.inject({
      method: 'PATCH', url: `${BASE}/${pend.json().id}`, headers: auth(f.operador), payload: { ativo: true },
    })
    expect(ativar.statusCode).toBe(422)
    const aprov = await app.inject({
      method: 'PATCH', url: `${BASE}/${pend.json().id}`, headers: auth(f.operador),
      payload: { status_meta: 'aprovado', ativo: true },
    })
    expect(aprov.json()).toMatchObject({ status_meta: 'aprovado', ativo: true })
    const rej = await app.inject({
      method: 'PATCH', url: `${BASE}/${pend.json().id}`, headers: auth(f.operador),
      payload: { status_meta: 'rejeitado' },
    })
    expect(rej.json()).toMatchObject({ status_meta: 'rejeitado', ativo: false })
  })

  it('novo aprovado da mesma chave e escopo desativa o anterior', async () => {
    if (!disponivel) return
    const f = await seed()
    const a = (await app.inject({
      method: 'POST', url: BASE, headers: auth(f.operador), payload: novo({ loja_id: f.lojaId }),
    })).json()
    const b = await app.inject({
      method: 'POST', url: BASE, headers: auth(f.operador),
      payload: novo({ loja_id: f.lojaId, nome_meta: 'l11d_promo_dia_v2' }),
    })
    expect(b.statusCode, b.body).toBe(201)
    const lista = (await app.inject({ method: 'GET', url: BASE, headers: auth(f.operador) })).json().itens
    expect(lista.find((t: { id: string }) => t.id === a.id).ativo).toBe(false)
    expect(lista.find((t: { id: string }) => t.id === b.json().id).ativo).toBe(true)
  })

  it('valida: chave sem camp., variaveis que nao batem com o texto e loja inexistente', async () => {
    if (!disponivel) return
    const f = await seed()
    const h = auth(f.operador)
    expect((await app.inject({ method: 'POST', url: BASE, headers: h, payload: novo({ chave: 'pedido.x' }) })).statusCode)
      .toBe(400)
    const incons = await app.inject({
      method: 'POST', url: BASE, headers: h, payload: novo({ variaveis: ['so_uma'] }),
    })
    expect(incons.statusCode).toBe(422)
    expect(incons.json().error.code).toBe('variaveis_inconsistentes')
    expect((await app.inject({
      method: 'POST', url: BASE, headers: h, payload: novo({ loja_id: randomUUID() }),
    })).statusCode).toBe(404)
  })

  it('escopo: membro de loja recebe 403 e suporte so le', async () => {
    if (!disponivel) return
    const f = await seed()
    expect((await app.inject({ method: 'GET', url: BASE, headers: authLoja(f.dono, f.lojaId) })).statusCode).toBe(403)
    expect((await app.inject({ method: 'GET', url: BASE })).statusCode).toBe(401)
    expect((await app.inject({ method: 'GET', url: BASE, headers: auth(f.suporte) })).statusCode).toBe(200)
    expect((await app.inject({
      method: 'POST', url: BASE, headers: auth(f.suporte), payload: novo(),
    })).statusCode).toBe(403)
  })
})
