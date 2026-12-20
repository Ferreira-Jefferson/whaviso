// Integracao: CRUD da allowlist pelo admin (permissao acessos_login:gerir, so admin por padrao) e enfileiramento do
// boas-vindas ao aprovar. Membro de loja (nao operador) e barrado (403).
import { randomUUID } from 'node:crypto'
import type { InjectOptions } from 'fastify'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarOperador, criarUsuario,
  fecharPools, limpar, novoCenario, poolApi, poolSuper, type Cenario,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarAcessosLoginRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

type App = Awaited<ReturnType<typeof construirApp>>

d('acessos_login: allowlist pelo operador (integracao)', () => {
  let app: App
  const c: Cenario = novoCenario()
  const emails: string[] = []
  let operador: string
  let operadorComum: string
  let financeiro: string
  let membroLoja: string

  beforeAll(async () => {
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado',
      SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173',
      RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'acessos-login', plugin: criarAcessosLoginRoutes() }],
    })
    await app.ready()

    const u = await criarUsuario(c)
    operador = u
    await criarOperador(u, 'admin')
    operadorComum = await criarUsuario(c)
    await criarOperador(operadorComum, 'operador')
    financeiro = await criarUsuario(c)
    await poolSuper.query("insert into public.operadores (id, user_id, nome, papel) values (gen_random_uuid(), $1, 'Fin', 'financeiro')", [financeiro])
    // Um membro de loja qualquer (nao operador) para o teste de 403.
    const dono = await criarUsuario(c)
    const contaId = await criarConta(c, dono)
    const lojaId = await criarLoja(contaId)
    membroLoja = await criarUsuario(c)
    await criarMembro(contaId, membroLoja, 'gerente', lojaId)
  })

  afterAll(async () => {
    await app?.close()
    for (const e of emails) {
      await poolSuper.query('delete from public.emails_outbox where para = $1', [e]).catch(() => {})
      await poolSuper.query('delete from public.acessos_permitidos where email = $1', [e]).catch(() => {})
    }
    await limpar(c)
    await fecharPools()
  })

  let seq = 0
  function chamar(user: string | null, method: InjectOptions['method'], url: string, payload?: object) {
    return app.inject({
      method,
      url: `/v1/acessos-login${url}`,
      headers: {
        'x-forwarded-for': `10.20.${seq++ & 255}.1`,
        ...(user ? { authorization: `Bearer ${user}` } : {}),
      },
      ...(payload ? { payload } : {}),
    })
  }

  it('membro de loja (nao operador) e barrado (403)', async () => {
    expect((await chamar(membroLoja, 'GET', '/')).statusCode).toBe(403)
    expect((await chamar(null, 'GET', '/')).statusCode).toBe(401)
  })

  it('operador e financeiro nao aprovam login (so admin), helena-r8v-43', async () => {
    for (const quem of [operadorComum, financeiro]) {
      expect((await chamar(quem, 'GET', '/')).statusCode).toBe(403)
      expect((await chamar(quem, 'POST', '/', { email: `x.${randomUUID().slice(0, 8)}@exemplo.com` })).statusCode).toBe(403)
    }
  })

  it('adiciona, lista, aprova (enfileira boas-vindas) e revoga', async () => {
    const email = `al.${randomUUID().slice(0, 8)}@exemplo.com`
    emails.push(email)

    // adicionar
    const add = await chamar(operador, 'POST', '/', { email: email.toUpperCase(), observacao: 'teste' })
    expect(add.statusCode).toBe(201)
    const dto = add.json()
    expect(dto).toMatchObject({ email, status: 'pendente', origem: 'admin' })

    // duplicado -> 409
    expect((await chamar(operador, 'POST', '/', { email })).statusCode).toBe(409)

    // listar com filtro pendente contem o novo
    const lista = await chamar(operador, 'GET', '/?status=pendente')
    expect(lista.statusCode).toBe(200)
    expect((lista.json() as { id: string }[]).some((x) => x.id === dto.id)).toBe(true)

    // aprovar -> aprovado + boas-vindas enfileirado
    const ap = await chamar(operador, 'POST', `/${dto.id}/aprovar`)
    expect(ap.statusCode).toBe(200)
    expect(ap.json()).toMatchObject({ status: 'aprovado', boas_vindas_enviado_em: expect.any(String) })
    const ob = await poolSuper.query('select template from public.emails_outbox where para = $1', [email])
    expect(ob.rows.map((r) => r.template)).toEqual(['boas_vindas'])

    // reaprovar nao reenfileira (dedupe + guarda)
    await chamar(operador, 'POST', `/${dto.id}/aprovar`)
    const ob2 = await poolSuper.query('select count(*)::int as n from public.emails_outbox where para = $1', [email])
    expect(ob2.rows[0].n).toBe(1)

    // revogar
    const rv = await chamar(operador, 'POST', `/${dto.id}/revogar`)
    expect(rv.statusCode).toBe(200)
    expect(rv.json().status).toBe('revogado')
  })

  it('aprovar id inexistente -> 404', async () => {
    expect((await chamar(operador, 'POST', `/${randomUUID()}/aprovar`)).statusCode).toBe(404)
  })

  it('GET /eu: estado de elegibilidade do proprio usuario (ativo/pendente/nao_cadastrado); 401 sem auth', async () => {
    // sem token -> 401
    expect((await chamar(null, 'GET', '/eu')).statusCode).toBe(401)

    // ativo: e-mail aprovado na allowlist
    const uAtivo = await criarUsuario(c)
    const eAtivo = `eu.ativo.${randomUUID().slice(0, 8)}@exemplo.com`
    emails.push(eAtivo)
    await poolSuper.query('update auth.users set email = $2 where id = $1', [uAtivo, eAtivo])
    await poolSuper.query(
      `insert into public.acessos_permitidos (email, status, origem, aprovado_em) values ($1, 'aprovado', 'admin', now())`,
      [eAtivo],
    )
    const rAtivo = await chamar(uAtivo, 'GET', '/eu')
    expect(rAtivo.statusCode).toBe(200)
    expect(rAtivo.json()).toEqual({ estado: 'ativo' })

    // pendente: cadastrado, aguardando aprovacao/pagamento
    const uPend = await criarUsuario(c)
    const ePend = `eu.pend.${randomUUID().slice(0, 8)}@exemplo.com`
    emails.push(ePend)
    await poolSuper.query('update auth.users set email = $2 where id = $1', [uPend, ePend])
    await poolSuper.query(
      `insert into public.acessos_permitidos (email, status, origem) values ($1, 'pendente', 'admin')`,
      [ePend],
    )
    expect((await chamar(uPend, 'GET', '/eu')).json()).toEqual({ estado: 'pendente' })

    // nao cadastrado: e-mail autenticado fora da allowlist
    const uNao = await criarUsuario(c)
    const eNao = `eu.nao.${randomUUID().slice(0, 8)}@exemplo.com`
    await poolSuper.query('update auth.users set email = $2 where id = $1', [uNao, eNao])
    expect((await chamar(uNao, 'GET', '/eu')).json()).toEqual({ estado: 'nao_cadastrado' })

    // patricia-r10-p3-pendente-operadora: a tentativa aparece como pendente na lista da operadora,
    // sem mudar o que a pessoa vê, e repetir a sonda não duplica a linha.
    emails.push(eNao)
    expect((await chamar(uNao, 'GET', '/eu')).json()).toEqual({ estado: 'nao_cadastrado' })
    const lista = (await chamar(operador, 'GET', '/?status=pendente')).json() as Array<{ email: string; status: string }>
    expect(lista.filter((a) => a.email === eNao)).toHaveLength(1)
    // helena-r11-001/004: a tentativa vem marcada e o filtro `tipo` separa tentativa de cadastro manual.
    const doNao = lista.find((a) => a.email === eNao)
    expect(doNao).toMatchObject({ tentativa: true, observacao: 'Tentou entrar sem acesso' })
    const tentativas = (await chamar(operador, 'GET', '/?tipo=tentativa')).json() as Array<{ email: string }>
    const manuais = (await chamar(operador, 'GET', '/?tipo=manual')).json() as Array<{ email: string }>
    expect(tentativas.some((a) => a.email === eNao)).toBe(true)
    expect(manuais.some((a) => a.email === eNao)).toBe(false)
    expect(tentativas.every((a) => (a as { tentativa?: boolean }).tentativa === true)).toBe(true)
    expect(manuais.every((a) => (a as { tentativa?: boolean }).tentativa === false)).toBe(true)
    // Membro de conta não vira pendente.
    const eMembro = `eu.membro.${randomUUID().slice(0, 8)}@exemplo.com`
    await poolSuper.query('update auth.users set email = $2 where id = $1', [membroLoja, eMembro])
    await chamar(membroLoja, 'GET', '/eu')
    const n = await poolSuper.query('select 1 from public.acessos_permitidos where lower(email) = $1', [eMembro])
    expect(n.rowCount).toBe(0)
  })

  it('limite contra enxurrada: sem tentativa nova quando já há 20 na última hora (helena-r11-004)', async () => {
    const marca = `enxurrada.${randomUUID().slice(0, 8)}`
    try {
      await poolSuper.query(
        `insert into public.acessos_permitidos (email, observacao, origem)
         select $1 || '.' || g || '@exemplo.com', 'Tentou entrar sem acesso', 'admin' from generate_series(1, 20) g`,
        [marca],
      )
      const u = await criarUsuario(c)
      const e = `eu.limite.${randomUUID().slice(0, 8)}@exemplo.com`
      emails.push(e)
      await poolSuper.query('update auth.users set email = $2 where id = $1', [u, e])
      expect((await chamar(u, 'GET', '/eu')).json()).toEqual({ estado: 'nao_cadastrado' })
      const n = await poolSuper.query('select 1 from public.acessos_permitidos where lower(email) = $1', [e])
      expect(n.rowCount).toBe(0)
    } finally {
      await poolSuper.query('delete from public.acessos_permitidos where email like $1', [`${marca}.%`])
    }
  })
})
