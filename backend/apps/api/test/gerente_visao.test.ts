// Integracao: a visao da gerente e o segundo perfil da equipe (verificacao V4, fase 1 das personas).
// Prova, com convite aceito de verdade: (1) a gerente ve e faz o que o cargo permite e nada alem, por
// rota sensivel; (2) a chave da IA e so do dono (a gerente le o estado, nao grava); (3) duas pessoas
// da mesma loja, cada uma na sua sessao, recebem as lojas e os acessos da propria conta, sem troca.
// O login real do Google nao existe aqui: o token ja vem verificado (token = user_id), que e o ponto
// em que a api assume a sessao.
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
import { lojasRoutes } from '../src/modules/lojas'
import { avaliacoesRoutes } from '../src/modules/avaliacoes'
import { cobrancaRoutes } from '../src/modules/plataforma_cobranca'
import { configuracoesLlmRoutes } from '../src/modules/configuracoes_llm'
import { pagamentosRoutes } from '../src/modules/pagamentos'
import { canaisRoutes } from '../src/modules/canais'
import { numerosRoutes } from '../src/modules/numeros_whatsapp'
import { zonasEntregaRoutes } from '../src/modules/zonas_entrega'
import { criarAcessosRoutes } from '../src/modules/acessos'
import { acessosLoginRoutes } from '../src/modules/acessos_login'
import { CATALOGO, padraoPermite } from '../src/shared/tenant'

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
    logger: criarLogger('gerente-visao-teste', 'silent'),
    verificador: verificadorFake,
    modulos: [
      { prefixo: 'conta', plugin: contaRoutes },
      { prefixo: 'lojas', plugin: lojasRoutes },
      { prefixo: 'avaliacoes', plugin: avaliacoesRoutes },
      { prefixo: 'plataforma-cobranca', plugin: cobrancaRoutes },
      { prefixo: 'llm', plugin: configuracoesLlmRoutes },
      { prefixo: 'pagamentos', plugin: pagamentosRoutes },
      { prefixo: 'canais', plugin: canaisRoutes },
      { prefixo: 'numeros', plugin: numerosRoutes },
      { prefixo: 'zonas', plugin: zonasEntregaRoutes },
      { prefixo: 'acessos', plugin: criarAcessosRoutes() },
      { prefixo: 'acessos-login', plugin: acessosLoginRoutes },
    ],
  })
  await app.ready()
  return app
}

d('visao da gerente e segundo perfil (integracao)', () => {
  const c = novoCenario()
  const emails: string[] = []
  let app: Awaited<ReturnType<typeof montarApp>>
  let dono: string
  let contaId: string
  let lojaA: string
  let lojaB: string
  let gerente: { id: string; email: string }
  let atendente: { id: string; email: string }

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

  /** O dono convida por e-mail e a pessoa aceita com o proprio login (o caminho real do produto). */
  async function convidarEAceitar(papel: 'gerente' | 'atendente', loja: string) {
    const pessoa = await usuarioComEmail(papel)
    const conv = await chamar(dono, 'POST', '/v1/conta/convites', {
      papel, loja_destino_id: loja, email: pessoa.email,
    })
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
    gerente = await convidarEAceitar('gerente', lojaA)
    atendente = await convidarEAceitar('atendente', lojaA)
  })
  afterAll(async () => {
    await app?.close()
    for (const e of emails) {
      await poolSuper.query('delete from public.acessos_permitidos where lower(email) = lower($1)', [e]).catch(() => {})
    }
    await limpar(c)
    await fecharPools()
  })

  it('os acessos da gerente depois do aceite sao exatamente os do cargo de gerente', async () => {
    const r = await chamar(gerente.id, 'GET', '/v1/acessos/minhas', undefined, lojaA)
    expect(r.statusCode, r.body).toBe(200)
    const dela: string[] = r.json().por_loja[lojaA]
    const esperado = CATALOGO.filter((p) => p.escopo === 'loja' && padraoPermite('loja', 'gerente', p.chave)).map((p) => p.chave)
    expect([...dela].sort()).toEqual([...esperado].sort())
    // O que o menu e as telas usam para esconder o que e do dono.
    for (const soDono of ['ia:configurar', 'canais:configurar', 'numeros_whatsapp:conectar', 'pagamentos:pix_trocar', 'pagamentos:configurar', 'fiscal:configurar', 'acessos:gerir']) {
      expect(dela, soDono).not.toContain(soDono)
    }
    for (const dela1 of ['pedidos:gerir', 'cardapio:gerir', 'relatorios:ver', 'ia:ver', 'pagamentos:ver']) {
      expect(dela, dela1).toContain(dela1)
    }
    // So a loja liberada aparece.
    expect(Object.keys(r.json().por_loja)).toEqual([lojaA])
  })

  it('a gerente ve a propria loja (so ela) com o papel de gerente', async () => {
    const r = await chamar(gerente.id, 'GET', '/v1/lojas')
    expect(r.statusCode, r.body).toBe(200)
    const itens: { id: string; papel?: string }[] = r.json().itens
    expect(itens.map((l) => l.id)).toEqual([lojaA])
    expect(itens[0]!.papel).toBe('gerente')
    // O dono, na mesma conta, ve as duas lojas.
    const doDono = (await chamar(dono, 'GET', '/v1/lojas')).json().itens as { id: string; papel?: string }[]
    expect(doDono.map((l) => l.id).sort()).toEqual([lojaA, lojaB].sort())
    expect(doDono.every((l) => l.papel === 'dono')).toBe(true)
  })

  it('o que a gerente PODE: leituras e gestao da loja liberada', async () => {
    const leituras = ['/v1/avaliacoes', '/v1/llm/credencial', '/v1/pagamentos/pix', '/v1/canais', '/v1/zonas']
    for (const url of leituras) {
      const r = await chamar(gerente.id, 'GET', url, undefined, lojaA)
      expect(r.statusCode, `${url}: ${r.body}`).toBe(200)
    }
  })

  it('a gerente le a configuração de recebimento, mas só o dono muda (marcos-r10-p3-gerente-recebimento)', async () => {
    const corpo = { pix_modo: 'intermediado', encargo_modo: 'absorve', cartao_habilitado: true }
    expect((await chamar(gerente.id, 'GET', '/v1/pagamentos/config', undefined, lojaA)).statusCode).toBe(200)
    const g = await chamar(gerente.id, 'PUT', '/v1/pagamentos/config', corpo, lojaA)
    expect(g.statusCode, g.body).toBe(403)
    const d = await chamar(dono, 'PUT', '/v1/pagamentos/config', corpo, lojaA)
    expect(d.statusCode, d.body).toBe(200)
  })

  it('o que a gerente NAO pode: rotas de dono respondem 403 e a loja de fora 404', async () => {
    const negadas: Array<[('GET' | 'POST' | 'PATCH' | 'PUT'), string, object | undefined]> = [
      ['GET', '/v1/conta', undefined],
      ['PATCH', '/v1/conta', { nome: 'Outro nome' }],
      ['GET', '/v1/plataforma-cobranca/minha-fatura', undefined],
      ['PUT', '/v1/llm/credencial', { provedor: 'openrouter', chave: 'sk-' + 'a'.repeat(40) }],
      ['PUT', '/v1/pagamentos/pix', { tipo: 'email', chave: 'dona@exemplo.com', titular: 'Dona', cidade: 'Sao Paulo' }],
      ['PUT', '/v1/canais', { canal: 'ifood', credencial: 'x'.repeat(24) }],
      ['POST', '/v1/numeros', { codigo: 'abc', waba_id: '123456', phone_number_id: '654321' }],
      ['POST', `/v1/lojas/${lojaA}/desativar`, undefined],
      ['POST', '/v1/conta/convites', { papel: 'dono' }],
      ['POST', '/v1/conta/convites', { papel: 'gerente', loja_destino_id: lojaB }],
      ['GET', '/v1/acessos', undefined],
    ]
    for (const [metodo, url, corpo] of negadas) {
      const r = await chamar(gerente.id, metodo, url, corpo, lojaA)
      expect(r.statusCode, `${metodo} ${url}: ${r.body}`).toBe(403)
    }
    expect((await chamar(gerente.id, 'GET', '/v1/avaliacoes', undefined, lojaB)).statusCode).toBe(404)
  })

  it('a chave da IA: a gerente le o estado e nunca recebe a chave nem grava', async () => {
    const dono1 = await chamar(dono, 'GET', '/v1/llm/credencial', undefined, lojaA)
    const ger = await chamar(gerente.id, 'GET', '/v1/llm/credencial', undefined, lojaA)
    expect(ger.statusCode).toBe(200)
    expect(ger.json()).toEqual(dono1.json())
    expect(ger.body).not.toMatch(/sk-/)
    for (const metodo of ['PUT', 'PATCH'] as const) {
      const corpo = metodo === 'PUT' ? { provedor: 'openrouter', chave: 'sk-' + 'b'.repeat(40) } : { ativo: true }
      expect((await chamar(gerente.id, metodo, '/v1/llm/credencial', corpo, lojaA)).statusCode, metodo).toBe(403)
    }
    expect((await chamar(gerente.id, 'POST', '/v1/llm/credencial/testar', { provedor: 'openrouter', chave: 'sk-' + 'c'.repeat(40) }, lojaA)).statusCode).toBe(403)
  })

  it('segundo perfil: dono, gerente e atendente na mesma loja, cada um na sua sessao, sem troca de acessos', async () => {
    const minhas = async (user: string) =>
      ((await chamar(user, 'GET', '/v1/acessos/minhas', undefined, lojaA)).json().por_loja[lojaA] ?? []) as string[]
    const [pDono, pGer, pAtd] = await Promise.all([minhas(dono), minhas(gerente.id), minhas(atendente.id)])
    expect(pDono).toContain('ia:configurar')
    expect(pGer).not.toContain('ia:configurar')
    expect(pGer).toContain('relatorios:ver')
    expect(pAtd).not.toContain('relatorios:ver')
    expect(pAtd).toContain('pedidos:gerir')
    expect(pAtd).not.toContain('ia:ver')

    // A mesma rota, tres sessoes, tres respostas conforme a pessoa.
    expect((await chamar(atendente.id, 'GET', '/v1/avaliacoes', undefined, lojaA)).statusCode).toBe(403)
    expect((await chamar(gerente.id, 'GET', '/v1/avaliacoes', undefined, lojaA)).statusCode).toBe(200)
    expect((await chamar(dono, 'GET', '/v1/avaliacoes', undefined, lojaA)).statusCode).toBe(200)

    // A loja do atendente e a mesma, com o papel dele.
    const lojas = (await chamar(atendente.id, 'GET', '/v1/lojas')).json().itens as { id: string; papel?: string }[]
    expect(lojas.map((l) => [l.id, l.papel])).toEqual([[lojaA, 'atendente']])
  })

  it('depois do token do Google: e-mail nao liberado nao abre conta; convidada ja entra com a conta certa', async () => {
    // Pessoa nova, sem convite e sem liberacao: a sonda de entrada diz que nao esta cadastrada.
    const estranha = await usuarioComEmail('estranha')
    const sonda = await chamar(estranha.id, 'GET', '/v1/acessos-login/eu')
    expect(sonda.statusCode, sonda.body).toBe(200)
    expect(sonda.json().estado).toBe('nao_cadastrado')
    expect((await chamar(estranha.id, 'POST', '/v1/conta', { nome: 'Intrusa' })).statusCode).toBe(403)

    // A gerente convidada foi liberada pelo convite e cai na conta do dono, nao numa conta nova.
    const dela = await chamar(gerente.id, 'GET', '/v1/acessos-login/eu')
    expect(dela.json().estado).toBe('ativo')
    const contas = await poolSuper.query('select count(*)::int as n from public.contas where dono_user_id = $1', [gerente.id])
    expect(contas.rows[0].n).toBe(0)
    const membro = await poolSuper.query(
      'select conta_id, loja_id, papel from public.membros where user_id = $1 and ativo', [gerente.id],
    )
    expect(membro.rows).toEqual([{ conta_id: contaId, loja_id: lojaA, papel: 'gerente' }])
  })
})
