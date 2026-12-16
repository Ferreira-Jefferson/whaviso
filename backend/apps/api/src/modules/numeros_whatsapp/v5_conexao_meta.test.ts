// V5 (fase 1, Cida/Kenji/Patrícia): conexão do WhatsApp com a Meta até a fronteira. O Graph é um
// fetch FALSO plugado na porta HTTP real (`criarMetaOnboardingHttp`): nunca sai rede. Prova que a
// conexão grava o número de cada loja, que o erro da Meta vira mensagem clara ao dono e que o
// token e o segredo do app nunca aparecem em resposta nem em log.
// O que só a produção prova: o popup do Embedded Signup devolve o `code`, a Meta aceita o app e
// a verificação do número (ver relatório da verificação V5).
import { createHash } from 'node:crypto'
import { Writable } from 'node:stream'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarCripto, criarMetaOnboardingHttp } from '../../shared/numeros'
import { criarRotasNumeros, numerosRoutes } from './routes'

const MASTER_KEY = 'master-key-de-teste-v5-conexao-meta-0123456789'
const cripto = criarCripto(MASTER_KEY)
const SEGREDO_APP = 'SEGREDO-DO-APP-META-NAO-VAZA'
const TOKEN_A = 'TOKEN-META-LOJA-A-NAO-VAZA'
const TOKEN_B = 'TOKEN-META-LOJA-B-NAO-VAZA'

const env = envSchema.parse({
  DATABASE_URL: 'postgresql://whaviso_api:whaviso_api_dev@127.0.0.1:5432/whaviso_dev',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  MASTER_KEY,
  RATE_LIMIT_DESLIGADO: 'true',
})

const sha = (s: string) => createHash('sha256').update(s).digest('hex')

/** Graph falso: o `code` decide o token; o phone_number_id decide o telefone exibido. */
function graphFalso(opcoes: { falharNo?: 'token' | 'telefone' | 'webhook'; status?: number } = {}) {
  const chamadas: string[] = []
  const fetchFn = (async (url: URL | string, init?: RequestInit) => {
    const u = new URL(String(url))
    chamadas.push(`${init?.method ?? 'GET'} ${u.pathname}`)
    const erro = () => new Response(JSON.stringify({ error: { message: `detalhe cru ${SEGREDO_APP}` } }), { status: opcoes.status ?? 400 })
    if (u.pathname.endsWith('/oauth/access_token')) {
      if (opcoes.falharNo === 'token') return erro()
      const code = u.searchParams.get('code')
      return new Response(JSON.stringify({ access_token: code === 'code-A' ? TOKEN_A : TOKEN_B }), { status: 200 })
    }
    if (u.pathname.endsWith('/subscribed_apps')) {
      if (opcoes.falharNo === 'webhook') return erro()
      return new Response('{"success":true}', { status: 200 })
    }
    if (opcoes.falharNo === 'telefone') return erro()
    const exibido = u.pathname.endsWith('PN-A') ? '+55 11 91111-0001' : '+55 21 92222-0002'
    return new Response(JSON.stringify({ display_phone_number: exibido, code_verification_status: 'VERIFIED' }), { status: 200 })
  }) as typeof fetch
  return { fetchFn, chamadas }
}

const d = (await bancoAcessivel()) ? describe : describe.skip

d('V5: conexão do WhatsApp com a Meta (Graph falso)', () => {
  const cen = novoCenario()
  const logs: string[] = []
  const destino = new Writable({ write(c: Buffer, _e, cb) { logs.push(c.toString('utf8')); cb() } })
  let dono = '', outroDono = ''
  let lojaA = '', lojaB = '', lojaDeOutro = ''

  const app = (fetchFn: typeof fetch) =>
    construirApp({
      env,
      pool: poolApi,
      logger: criarLogger('v5-meta', 'info', destino),
      verificador: verificadorFake,
      modulos: [{
        prefixo: 'numeros',
        plugin: criarRotasNumeros({ cripto, onboarding: criarMetaOnboardingHttp({ appId: 'app-1', appSecret: SEGREDO_APP, fetchFn }) }),
      }],
    })
  const conectar = (a: Awaited<ReturnType<typeof app>>, loja: string, codigo: string, pn: string, waba: string, user = dono) =>
    a.inject({
      method: 'POST',
      url: '/v1/numeros',
      remoteAddress: `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      payload: { codigo, waba_id: waba, phone_number_id: pn },
    })
  const listar = (a: Awaited<ReturnType<typeof app>>, loja: string) =>
    a.inject({ method: 'GET', url: '/v1/numeros', headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja } })

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    outroDono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    const contaOutro = await criarConta(cen, outroDono)
    lojaA = await criarLoja(conta)
    lojaB = await criarLoja(conta)
    lojaDeOutro = await criarLoja(contaOutro)
    await criarMembro(conta, dono, 'dono', null)
    await criarMembro(contaOutro, outroDono, 'dono', null)
  })

  afterAll(async () => {
    for (const l of [lojaA, lojaB, lojaDeOutro]) {
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('duas lojas da mesma conta conectam cada uma o seu número; cada lista mostra só o dela', async () => {
    const { fetchFn, chamadas } = graphFalso()
    const a = await app(fetchFn)
    try {
      const ra = await conectar(a, lojaA, 'code-A', 'PN-A', 'WABA-A')
      const rb = await conectar(a, lojaB, 'code-B', 'PN-B', 'WABA-B')
      expect(ra.statusCode, ra.body).toBe(201)
      expect(rb.statusCode, rb.body).toBe(201)
      expect(ra.json()).toMatchObject({ loja_id: lojaA, phone_number_id: 'PN-A', status: 'conectado', verificado: true })
      expect(rb.json()).toMatchObject({ loja_id: lojaB, phone_number_id: 'PN-B', status: 'conectado', verificado: true })
      // O fluxo seguiu a ordem da Meta: troca o código, lê o telefone, assina o webhook.
      expect(chamadas.slice(0, 3).map((c) => c.split(' ')[1]?.split('/').pop())).toEqual(['access_token', 'PN-A', 'subscribed_apps'])

      // O banco guarda o número de cada loja: hash do E.164 e token cifrado do token da própria loja.
      const { rows } = await poolSuper.query(
        'select loja_id, phone_number_id, waba_id, numero_hash, token_cifrado from public.numeros_whatsapp where loja_id = any($1::uuid[])',
        [[lojaA, lojaB]],
      )
      const daA = rows.find((r) => r.loja_id === lojaA)!
      const daB = rows.find((r) => r.loja_id === lojaB)!
      expect(daA).toMatchObject({ phone_number_id: 'PN-A', waba_id: 'WABA-A', numero_hash: sha('+5511911110001') })
      expect(daB).toMatchObject({ phone_number_id: 'PN-B', waba_id: 'WABA-B', numero_hash: sha('+5521922220002') })
      expect(cripto.decifrar(daA.token_cifrado)).toBe(TOKEN_A)
      expect(cripto.decifrar(daB.token_cifrado)).toBe(TOKEN_B)

      const la = (await listar(a, lojaA)).json().numeros
      const lb = (await listar(a, lojaB)).json().numeros
      expect(la.map((n: { phone_number_id: string }) => n.phone_number_id)).toEqual(['PN-A'])
      expect(lb.map((n: { phone_number_id: string }) => n.phone_number_id)).toEqual(['PN-B'])
      // Outro dono não vê os números do Kenji.
      const alheia = await a.inject({ method: 'GET', url: '/v1/numeros', headers: { authorization: `Bearer ${outroDono}`, 'x-loja-id': lojaDeOutro } })
      expect(alheia.json().numeros).toHaveLength(0)
      // Nenhum segredo nas respostas.
      for (const corpo of [ra.body, rb.body, JSON.stringify(la), JSON.stringify(lb)]) {
        expect(corpo).not.toContain(TOKEN_A)
        expect(corpo).not.toContain(TOKEN_B)
        expect(corpo).not.toContain('91111')
      }
    } finally {
      await a.close()
    }
  })

  it.each([
    ['troca do código (código expirado)', 'token', 400],
    ['leitura do telefone (token recusado)', 'telefone', 401],
    ['assinatura do webhook', 'webhook', 500],
  ] as const)('erro da Meta na %s vira mensagem clara, não grava número e não vaza segredo', async (_nome, onde, status) => {
    const { fetchFn } = graphFalso({ falharNo: onde, status })
    const a = await app(fetchFn)
    try {
      const antes = await poolSuper.query('select count(*)::int as n from public.numeros_whatsapp where loja_id = $1', [lojaDeOutro])
      const r = await conectar(a, lojaDeOutro, 'code-X', 'PN-X', 'WABA-X', outroDono)
      expect(r.statusCode).toBe(424)
      expect(r.json().error.code).toBe('meta_indisponivel')
      expect(r.json().error.message).toContain('Não foi possível concluir com a Meta. Confira o código e os dois IDs, ou gere um código novo, e tente de novo.')
      expect(r.body).not.toContain(SEGREDO_APP)
      expect(r.json().error.message).toContain('Motivo da Meta: detalhe cru')
      const depois = await poolSuper.query('select count(*)::int as n from public.numeros_whatsapp where loja_id = $1', [lojaDeOutro])
      expect(depois.rows[0].n).toBe(antes.rows[0].n)
    } finally {
      await a.close()
    }
  })

  it('Meta fora do ar (rede cai) também vira a mensagem clara, sem texto técnico', async () => {
    const a = await app((async () => { throw new TypeError('fetch failed ECONNRESET') }) as typeof fetch)
    try {
      const r = await conectar(a, lojaDeOutro, 'code-X', 'PN-Y', 'WABA-Y', outroDono)
      expect(r.statusCode).toBe(424)
      expect(r.json().error.message).toContain('tente de novo')
      expect(r.body).not.toContain('ECONNRESET')
    } finally {
      await a.close()
    }
  })

  it('servidor sem as credenciais do app Meta: 503 com mensagem para o dono, sem nome de variável', async () => {
    const guardados = { id: process.env.META_APP_ID, segredo: process.env.META_APP_SECRET }
    delete process.env.META_APP_ID
    delete process.env.META_APP_SECRET
    const semMeta = await construirApp({
      env,
      pool: poolApi,
      logger: false,
      verificador: verificadorFake,
      modulos: [{ prefixo: 'numeros', plugin: numerosRoutes }],
    })
    try {
      const r = await semMeta.inject({
        method: 'POST',
        url: '/v1/numeros',
        headers: { authorization: `Bearer ${outroDono}`, 'x-loja-id': lojaDeOutro },
        payload: { codigo: 'code-X', waba_id: 'W', phone_number_id: 'P' },
      })
      expect(r.statusCode).toBe(503)
      expect(r.json().error.code).toBe('configuracao_ausente')
      expect(r.json().error.message).toContain('suporte')
      expect(r.body).not.toContain('META_APP')
    } finally {
      await semMeta.close()
      if (guardados.id !== undefined) process.env.META_APP_ID = guardados.id
      if (guardados.segredo !== undefined) process.env.META_APP_SECRET = guardados.segredo
    }
  })

  it('token, segredo do app e telefone nunca entram em log', () => {
    const tudo = logs.join('\n')
    for (const s of [TOKEN_A, TOKEN_B, SEGREDO_APP, '91111', '92222']) expect(tudo).not.toContain(s)
  })
})
