// Integracao: equipe por loja. O dono convida a gerente por e-mail para UMA loja; ela entra so nessa
// loja. Prova: o convite libera o login (allowlist), o aceite exige o e-mail certo, a gerente recebe
// 404 em loja nao liberada e 403 em rota de dono (conta, plano/fatura, chave da IA), e cancelar o
// convite ou tirar o acesso fecha a porta de novo.
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { contaRoutes } from '../src/modules/conta'
import { avaliacoesRoutes } from '../src/modules/avaliacoes'
import { cobrancaRoutes } from '../src/modules/plataforma_cobranca'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

async function montarApp() {
  const app = await construirApp({
    env: { ...env, RATE_LIMIT_DESLIGADO: true },
    pool: poolApi,
    logger: criarLogger('equipe-teste', 'silent'),
    verificador: verificadorFake,
    modulos: [
      { prefixo: 'conta', plugin: contaRoutes },
      { prefixo: 'avaliacoes', plugin: avaliacoesRoutes },
      { prefixo: 'plataforma-cobranca', plugin: cobrancaRoutes },
    ],
  })
  await app.ready()
  return app
}

d('equipe por loja: convite de gerente (integracao)', () => {
  const c = novoCenario()
  const emails: string[] = []
  let app: Awaited<ReturnType<typeof montarApp>>
  let dono: string
  let contaId: string
  let lojaA: string
  let lojaB: string

  const chamar = (
    user: string,
    metodo: 'GET' | 'POST' | 'PATCH',
    url: string,
    payload?: object,
    loja?: string,
  ) =>
    app.inject({
      method: metodo,
      url,
      headers: { authorization: `Bearer ${user}`, ...(loja ? { 'x-loja-id': loja } : {}) },
      ...(payload ? { payload } : {}),
    })

  async function usuarioComEmail(): Promise<{ id: string; email: string }> {
    const id = await criarUsuario(c)
    const email = `gerente.${randomUUID().slice(0, 8)}@exemplo.com`
    await poolSuper.query('update auth.users set email = $2 where id = $1', [id, email])
    emails.push(email)
    return { id, email }
  }

  const tokenDe = (link: string): string => link.split('/convite/')[1]!

  beforeAll(async () => {
    dono = await criarUsuario(c)
    contaId = await criarConta(c, dono)
    await criarMembro(contaId, dono, 'dono', null)
    lojaA = await criarLoja(contaId)
    lojaB = await criarLoja(contaId)
    app = await montarApp()
  })
  afterAll(async () => {
    await app?.close()
    for (const e of emails) {
      await poolSuper.query('delete from public.acessos_permitidos where lower(email) = lower($1)', [e]).catch(() => {})
    }
    await limpar(c)
    await fecharPools()
  })

  it('o convite libera o e-mail no login; o aceite exige o e-mail certo', async () => {
    const g = await usuarioComEmail()
    const r = await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaA, email: g.email })
    expect(r.statusCode, r.body).toBe(201)
    const conv = r.json()
    expect(conv.email).toBe(g.email)

    const lib = await poolSuper.query('select status from public.acessos_permitidos where lower(email) = lower($1)', [g.email])
    expect(lib.rows[0]?.status).toBe('aprovado')

    // Outra pessoa com o link vazado nao aceita.
    const intruso = await usuarioComEmail()
    const negado = await chamar(intruso.id, 'POST', '/v1/conta/convites/aceitar', { token: tokenDe(conv.link) })
    expect(negado.statusCode).toBe(403)
    expect(negado.json().error.code).toBe('convite_de_outro_email')

    const ok = await chamar(g.id, 'POST', '/v1/conta/convites/aceitar', { token: tokenDe(conv.link) })
    expect(ok.statusCode, ok.body).toBe(200)
    expect(ok.json()).toMatchObject({ conta_id: contaId, loja_id: lojaA, papel: 'gerente' })

    // O dono ve o e-mail da gerente na lista de membros.
    const membros = (await chamar(dono, 'GET', '/v1/conta/membros')).json().membros
    expect(membros.find((m: { user_id: string }) => m.user_id === g.id)).toMatchObject({
      email: g.email,
      loja_id: lojaA,
      papel: 'gerente',
    })
  })

  it('gerente da loja A: 200 na loja A, 404 na loja B, 403 em rota de dono', async () => {
    const g = await usuarioComEmail()
    const conv = (await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaA, email: g.email })).json()
    expect((await chamar(g.id, 'POST', '/v1/conta/convites/aceitar', { token: tokenDe(conv.link) })).statusCode).toBe(200)

    // Loja liberada: relatorio (relatorios:ver) abre. Loja nao liberada: 404, sem vazar a existencia.
    expect((await chamar(g.id, 'GET', '/v1/avaliacoes', undefined, lojaA)).statusCode).toBe(200)
    expect((await chamar(g.id, 'GET', '/v1/avaliacoes', undefined, lojaB)).statusCode).toBe(404)

    // Rotas de dono: conta, plano/fatura.
    expect((await chamar(g.id, 'GET', '/v1/conta')).statusCode).toBe(403)
    expect((await chamar(g.id, 'PATCH', '/v1/conta', { nome: 'Minha' })).statusCode).toBe(403)
    expect((await chamar(g.id, 'GET', '/v1/plataforma-cobranca/minha-fatura', undefined, lojaA)).statusCode).toBe(403)

    // Nao convida para a loja B nem para dono.
    expect((await chamar(g.id, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaB })).statusCode).toBe(403)
    expect((await chamar(g.id, 'POST', '/v1/conta/convites', { papel: 'dono' })).statusCode).toBe(403)
  })

  it('a grade do gerente nao tem conta, plano nem chave da IA', async () => {
    const r = await poolSuper.query<{ permissao_chave: string }>(
      `select permissao_chave from public.papel_permissoes
        where escopo = 'loja' and papel = 'gerente' and permitido`,
    )
    const chaves = r.rows.map((x) => x.permissao_chave)
    expect(chaves).toContain('relatorios:ver')
    for (const proibida of ['conta:gerir', 'ia:configurar']) expect(chaves).not.toContain(proibida)
  })

  it('duas lojas = dois convites do mesmo e-mail; um aceite leva as duas', async () => {
    const g = await usuarioComEmail()
    const a = (await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaA, email: g.email })).json()
    const b = await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaB, email: g.email })
    expect(b.statusCode).toBe(201)
    const lista = (await chamar(dono, 'GET', '/v1/conta/convites')).json().convites
    expect(lista.filter((x: { email: string }) => x.email === g.email)).toHaveLength(2)

    expect((await chamar(g.id, 'POST', '/v1/conta/convites/aceitar', { token: tokenDe(a.link) })).statusCode).toBe(200)
    const lojas = await poolSuper.query<{ loja_id: string }>(
      'select loja_id from public.membros where user_id = $1 and ativo order by loja_id', [g.id],
    )
    expect(lojas.rows.map((x) => x.loja_id).sort()).toEqual([lojaA, lojaB].sort())
    expect((await chamar(g.id, 'GET', '/v1/avaliacoes', undefined, lojaB)).statusCode).toBe(200)
  })

  it('cancelar o convite tira a liberacao do login e invalida o link', async () => {
    const g = await usuarioComEmail()
    const conv = (await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaA, email: g.email })).json()
    expect((await chamar(dono, 'POST', `/v1/conta/convites/${conv.id}/revogar`)).statusCode).toBe(204)
    const lib = await poolSuper.query('select status from public.acessos_permitidos where lower(email) = lower($1)', [g.email])
    expect(lib.rows[0]?.status).toBe('revogado')
    expect((await chamar(g.id, 'POST', '/v1/conta/convites/aceitar', { token: tokenDe(conv.link) })).statusCode).toBe(410)
  })

  it('tirar o acesso: a gerente perde a loja e o e-mail deixa de entrar', async () => {
    const g = await usuarioComEmail()
    const conv = (await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaA, email: g.email })).json()
    await chamar(g.id, 'POST', '/v1/conta/convites/aceitar', { token: tokenDe(conv.link) })
    const membro = (await chamar(dono, 'GET', '/v1/conta/membros')).json().membros.find(
      (m: { user_id: string }) => m.user_id === g.id,
    )
    const r = await chamar(dono, 'PATCH', `/v1/conta/membros/${membro.id}`, { ativo: false })
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toMatchObject({ ativo: false, email: g.email })
    expect((await chamar(g.id, 'GET', '/v1/avaliacoes', undefined, lojaA)).statusCode).toBe(403)
    const lib = await poolSuper.query('select status from public.acessos_permitidos where lower(email) = lower($1)', [g.email])
    expect(lib.rows[0]?.status).toBe('revogado')
  })

  it('e-mail ja aprovado por outro caminho nao e tocado ao cancelar; revogado pelo operador bloqueia o convite', async () => {
    const g = await usuarioComEmail()
    await poolSuper.query(
      `insert into public.acessos_permitidos (email, status, origem, aprovado_em) values ($1, 'aprovado', 'pagamento', now())`,
      [g.email],
    )
    const conv = (await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'atendente', loja_destino_id: lojaA, email: g.email })).json()
    await chamar(dono, 'POST', `/v1/conta/convites/${conv.id}/revogar`)
    const lib = await poolSuper.query('select status from public.acessos_permitidos where lower(email) = lower($1)', [g.email])
    expect(lib.rows[0]?.status).toBe('aprovado')

    const r = await usuarioComEmail()
    await poolSuper.query(
      `insert into public.acessos_permitidos (email, status, origem) values ($1, 'revogado', 'admin')`, [r.email],
    )
    const bloq = await chamar(dono, 'POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaA, email: r.email })
    expect(bloq.statusCode).toBe(422)
    expect(bloq.json().error.code).toBe('acesso_revogado')
  })
})
