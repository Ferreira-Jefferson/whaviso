// Integracao: o cargo `financeiro` da loja (leva 9, tania-l8-papel-financeiro). Prova, com convite aceito
// de verdade: (1) a grade dele e exatamente a do catalogo; (2) abre caixa, contas a pagar, acerto do
// motoboy, relatorios, custos e fiscal; (3) recebe 403 em cardapio, equipe, chave Pix, canais, clientes
// e pedidos; (4) a loja irma nao liberada responde 404; (5) o gerente nao convida gerente.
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
import { caixaRoutes } from '../src/modules/caixa'
import { contasPagarRoutes } from '../src/modules/contas_pagar'
import { relatoriosRoutes } from '../src/modules/relatorios'
import { custosRoutes } from '../src/modules/custos'
import { fiscalRoutes } from '../src/modules/fiscal'
import { avaliacoesRoutes } from '../src/modules/avaliacoes'
import { pagamentosRoutes } from '../src/modules/pagamentos'
import { canaisRoutes } from '../src/modules/canais'
import { pessoasRoutes } from '../src/modules/pessoas'
import { clientesRoutes } from '../src/modules/clientes'
import { pedidosRoutes } from '../src/modules/pedidos'
import { cardapioRoutes } from '../src/modules/cardapio'
import { criarAcessosRoutes } from '../src/modules/acessos'
import { CATALOGO, padraoPermite } from '../src/shared/tenant'

// Contas a pagar e fiscal cifram dado sensivel: o teste precisa de uma chave mestra (so de teste).
process.env['MASTER_KEY'] ??= 'chave-mestra-so-de-teste-0123456789abcdef'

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
    logger: criarLogger('financeiro-visao-teste', 'silent'),
    verificador: verificadorFake,
    modulos: [
      { prefixo: 'conta', plugin: contaRoutes },
      { prefixo: 'caixa', plugin: caixaRoutes },
      { prefixo: 'contas-pagar', plugin: contasPagarRoutes },
      { prefixo: 'relatorios', plugin: relatoriosRoutes },
      { prefixo: 'custos', plugin: custosRoutes },
      { prefixo: 'fiscal', plugin: fiscalRoutes },
      { prefixo: 'avaliacoes', plugin: avaliacoesRoutes },
      { prefixo: 'pagamentos', plugin: pagamentosRoutes },
      { prefixo: 'canais', plugin: canaisRoutes },
      { prefixo: 'pessoas', plugin: pessoasRoutes },
      { prefixo: 'clientes', plugin: clientesRoutes },
      { prefixo: 'pedidos', plugin: pedidosRoutes },
      { prefixo: 'cardapio', plugin: cardapioRoutes },
      { prefixo: 'acessos', plugin: criarAcessosRoutes() },
    ],
  })
  await app.ready()
  return app
}

d('cargo financeiro da loja (integracao)', () => {
  const c = novoCenario()
  const emails: string[] = []
  let app: Awaited<ReturnType<typeof montarApp>>
  let dono: string
  let contaId: string
  let lojaA: string
  let lojaB: string
  let financeiro: { id: string; email: string }
  let gerente: { id: string; email: string }

  const chamar = (
    user: string,
    metodo: 'GET' | 'POST' | 'PATCH' | 'PUT',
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

  async function usuarioComEmail(prefixo: string): Promise<{ id: string; email: string }> {
    const id = await criarUsuario(c)
    const email = `${prefixo}.${randomUUID().slice(0, 8)}@exemplo.com`
    await poolSuper.query('update auth.users set email = $2 where id = $1', [id, email])
    emails.push(email)
    return { id, email }
  }

  const tokenDe = (link: string): string => link.split('/convite/')[1]!

  /** O dono escolhe o cargo no convite e a pessoa aceita com o proprio login. */
  async function convidarEAceitar(papel: 'gerente' | 'financeiro', loja: string) {
    const pessoa = await usuarioComEmail(papel)
    const conv = await chamar(dono, 'POST', '/v1/conta/convites', { papel, loja_destino_id: loja, email: pessoa.email })
    expect(conv.statusCode, conv.body).toBe(201)
    const ok = await chamar(pessoa.id, 'POST', '/v1/conta/convites/aceitar', { token: tokenDe(conv.json().link) })
    expect(ok.statusCode, ok.body).toBe(200)
    expect(ok.json()).toMatchObject({ conta_id: contaId, loja_id: loja, papel })
    return pessoa
  }

  beforeAll(async () => {
    dono = await criarUsuario(c)
    contaId = await criarConta(c, dono)
    await criarMembro(contaId, dono, 'dono', null)
    lojaA = await criarLoja(contaId)
    lojaB = await criarLoja(contaId)
    app = await montarApp()
    financeiro = await convidarEAceitar('financeiro', lojaA)
    gerente = await convidarEAceitar('gerente', lojaA)
  })
  afterAll(async () => {
    await app?.close()
    for (const e of emails) {
      await poolSuper.query('delete from public.acessos_permitidos where lower(email) = lower($1)', [e]).catch(() => {})
    }
    await limpar(c)
    await fecharPools()
  })

  it('a grade do financeiro no banco e a do catalogo, e nao tem nada de dono', async () => {
    const r = await chamar(financeiro.id, 'GET', '/v1/acessos/minhas', undefined, lojaA)
    expect(r.statusCode, r.body).toBe(200)
    const dele: string[] = r.json().por_loja[lojaA]
    const esperado = CATALOGO.filter((p) => p.escopo === 'loja' && padraoPermite('loja', 'financeiro', p.chave)).map((p) => p.chave)
    expect([...dele].sort()).toEqual([...esperado].sort())
    for (const chave of ['caixa:gerir', 'contas_pagar:gerir', 'relatorios:ver', 'custos:ver', 'fiscal:gerir']) {
      expect(dele, chave).toContain(chave)
    }
    for (const chave of [
      'cardapio:gerir', 'pessoas:ver', 'pessoas:gerir', 'pagamentos:ver', 'pagamentos:pix_trocar', 'canais:ver',
      'fluxo:ver', 'conversas:ver', 'clientes:ver', 'dados_sensiveis:revelar', 'pedidos:ver', 'fiscal:configurar',
    ]) {
      expect(dele, chave).not.toContain(chave)
    }
    expect(Object.keys(r.json().por_loja)).toEqual([lojaA])
  })

  it('o que o financeiro abre: caixa, contas a pagar, acerto, relatorios, custos e fiscal', async () => {
    const abre = [
      '/v1/caixa/aberto',
      '/v1/contas-pagar',
      '/v1/contas-pagar/contas',
      '/v1/contas-pagar/acertos?de=2026-12-01&ate=2026-12-16',
      '/v1/custos/resumo',
      '/v1/relatorios/dimensoes',
      '/v1/fiscal/config',
    ]
    for (const url of abre) {
      const r = await chamar(financeiro.id, 'GET', url, undefined, lojaA)
      expect(r.statusCode, `${url}: ${r.body}`).toBe(200)
    }
  })

  it('o que o financeiro NAO abre: cardapio, equipe, Pix, canais, clientes, pedidos e convites respondem 403', async () => {
    const negadas: Array<[('GET' | 'POST' | 'PATCH' | 'PUT'), string, object | undefined]> = [
      ['GET', '/v1/cardapio', undefined],
      ['GET', '/v1/pessoas', undefined],
      ['GET', '/v1/pagamentos/pix', undefined],
      // tania-r10-p3-avaliacoes: avaliações não são do financeiro, mesmo com `relatorios:ver`.
      ['GET', '/v1/avaliacoes', undefined],
      ['GET', '/v1/avaliacoes/resumo', undefined],
      ['PUT', '/v1/pagamentos/config', { pix_modo: 'intermediado', encargo_modo: 'absorve', cartao_habilitado: true }],
      ['PUT', '/v1/pagamentos/pix', { tipo: 'email', chave: 'x@exemplo.com', titular: 'Fulano', cidade: 'Sao Paulo' }],
      ['GET', '/v1/canais', undefined],
      ['GET', '/v1/clientes', undefined],
      ['GET', '/v1/pedidos', undefined],
      ['GET', '/v1/conta', undefined],
      ['GET', '/v1/conta/convites', undefined],
      ['POST', '/v1/conta/convites', { papel: 'atendente' }],
      ['GET', '/v1/acessos', undefined],
    ]
    for (const [metodo, url, corpo] of negadas) {
      const r = await chamar(financeiro.id, metodo, url, corpo, lojaA)
      expect(r.statusCode, `${metodo} ${url}: ${r.body}`).toBe(403)
    }
  })

  it('a loja irma que nao foi liberada responde 404 em tudo, mesmo no que o cargo abre', async () => {
    for (const url of ['/v1/caixa/aberto', '/v1/contas-pagar', '/v1/relatorios/dimensoes', '/v1/fiscal/config']) {
      expect((await chamar(financeiro.id, 'GET', url, undefined, lojaB)).statusCode, url).toBe(404)
    }
  })

  it('o gerente convida atendente e financeiro, mas nao gerente; o dono convida os tres', async () => {
    const corpo = (papel: string) => ({ papel, loja_destino_id: lojaA })
    expect((await chamar(gerente.id, 'POST', '/v1/conta/convites', corpo('financeiro'), lojaA)).statusCode).toBe(201)
    expect((await chamar(gerente.id, 'POST', '/v1/conta/convites', corpo('atendente'), lojaA)).statusCode).toBe(201)
    const g = await chamar(gerente.id, 'POST', '/v1/conta/convites', corpo('gerente'), lojaA)
    expect(g.statusCode).toBe(403)
    expect(g.json().error.code).toBe('apenas_dono')
    expect((await chamar(gerente.id, 'POST', '/v1/conta/convites', { papel: 'dono' }, lojaA)).statusCode).toBe(403)
    expect((await chamar(dono, 'POST', '/v1/conta/convites', corpo('gerente'), lojaA)).statusCode).toBe(201)
  })
})
