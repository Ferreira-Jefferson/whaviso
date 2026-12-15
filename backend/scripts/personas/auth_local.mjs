import { fileURLToPath } from 'node:url'
// Supabase Auth LOCAL para o laboratório de personas (só dev, nunca produção).
//
// Emula o mínimo do GoTrue que o app usa: JWKS, login por id_token do Google
// (signInWithIdToken), refresh, /user e logout. O app não muda: a api valida o JWT
// pelo JWKS daqui (SUPABASE_URL aponta para este servidor) e o front fala com ele
// pelo supabase-js. O "Google" é falso: o navegador das personas troca o script do
// GIS por um seletor de conta local (ver navegador.mjs), e o id_token é um JSON
// sem assinatura com e-mail e nome da persona.
//
// Uso (de dentro de backend/):
//   node scripts/personas/auth_local.mjs
// Env: PERSONAS_DB_URL (Postgres do laboratório, usuário postgres),
//      PERSONAS_AUTH_PORTA (padrão 54398), PERSONAS_ESTADO (pasta de estado).
import { createServer } from 'node:http'
import { randomUUID, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'
import { SignJWT, exportJWK, generateKeyPair, importJWK, jwtVerify } from 'jose'

const PORTA = Number(process.env.PERSONAS_AUTH_PORTA ?? 54398)
const BASE = `http://127.0.0.1:${PORTA}`
const ISS = `${BASE}/auth/v1`
const ESTADO = process.env.PERSONAS_ESTADO ?? fileURLToPath(new URL('../../../.claude/personas-qa/estado', import.meta.url))
const DB_URL = process.env.PERSONAS_DB_URL ?? 'postgresql://postgres:personas_dev@127.0.0.1:54399/whaviso_personas'
const VALIDADE_S = 60 * 60 // 1h, igual ao Supabase: força o caminho de refresh do front

mkdirSync(ESTADO, { recursive: true })
const pool = new pg.Pool({ connectionString: DB_URL, max: 3 })

// Chave ES256 persistida: tokens continuam válidos se o servidor reiniciar.
const arqChave = join(ESTADO, 'auth_chave.json')
let privada, publicaJwk
if (existsSync(arqChave)) {
  const salvo = JSON.parse(readFileSync(arqChave, 'utf8'))
  privada = await importJWK(salvo.privada, 'ES256')
  publicaJwk = salvo.publica
} else {
  const par = await generateKeyPair('ES256', { extractable: true })
  privada = par.privateKey
  const privJwk = await exportJWK(par.privateKey)
  publicaJwk = { ...(await exportJWK(par.publicKey)), kid: 'personas-1', alg: 'ES256', use: 'sig' }
  writeFileSync(arqChave, JSON.stringify({ privada: privJwk, publica: publicaJwk }))
}
const publica = await importJWK(publicaJwk, 'ES256')

// refresh_token -> user_id (persistido para sobreviver a reinício)
const arqRefresh = join(ESTADO, 'auth_refresh.json')
const refresh = existsSync(arqRefresh) ? JSON.parse(readFileSync(arqRefresh, 'utf8')) : {}
const salvarRefresh = () => writeFileSync(arqRefresh, JSON.stringify(refresh))

async function usuarioPorEmail(email, nome) {
  const { rows } = await pool.query('select id, email, raw_user_meta_data from auth.users where lower(email) = lower($1)', [email])
  if (rows[0]) return rows[0]
  const meta = { full_name: nome, name: nome, email, email_verified: true }
  const ins = await pool.query(
    'insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id, email, raw_user_meta_data',
    [email, meta],
  )
  const u = ins.rows[0]
  await pool.query(
    `insert into auth.identities (id, user_id, provider, identity_data) values ($1, $2, 'google', $3)
     on conflict do nothing`,
    [`google-${u.id}`, u.id, { sub: u.id, email, name: nome }],
  )
  return u
}

async function usuarioPorId(id) {
  const { rows } = await pool.query('select id, email, raw_user_meta_data from auth.users where id = $1', [id])
  return rows[0] ?? null
}

function objetoUsuario(u) {
  const agora = new Date().toISOString()
  return {
    id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email,
    email_confirmed_at: agora, phone: '', confirmed_at: agora, last_sign_in_at: agora,
    app_metadata: { provider: 'google', providers: ['google'] },
    user_metadata: u.raw_user_meta_data ?? {},
    identities: [{ id: `google-${u.id}`, user_id: u.id, provider: 'google', identity_data: u.raw_user_meta_data ?? {} }],
    created_at: agora, updated_at: agora, is_anonymous: false,
  }
}

async function emitirSessao(u) {
  const agora = Math.floor(Date.now() / 1000)
  const access_token = await new SignJWT({
    email: u.email, role: 'authenticated', aal: 'aal1', session_id: randomUUID(),
    app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: u.raw_user_meta_data ?? {},
  })
    .setProtectedHeader({ alg: 'ES256', kid: publicaJwk.kid, typ: 'JWT' })
    .setSubject(u.id).setIssuer(ISS).setAudience('authenticated')
    .setIssuedAt(agora).setExpirationTime(agora + VALIDADE_S)
    .sign(privada)
  const rt = randomBytes(24).toString('base64url')
  refresh[rt] = u.id
  salvarRefresh()
  return {
    access_token, token_type: 'bearer', expires_in: VALIDADE_S, expires_at: agora + VALIDADE_S,
    refresh_token: rt, user: objetoUsuario(u),
  }
}

function lerCorpo(req) {
  return new Promise((ok) => {
    let s = ''
    req.on('data', (c) => (s += c))
    req.on('end', () => {
      try { ok(s ? JSON.parse(s) : {}) } catch { ok({}) }
    })
  })
}

function responder(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(corpo === undefined ? '' : JSON.stringify(corpo))
}

function erro(res, status, code, msg) {
  responder(res, status, { code: status, error_code: code, msg, error: code, error_description: msg })
}

const servidor = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin ?? '*')
  res.setHeader('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info, x-supabase-api-version')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS')
  res.setHeader('Access-Control-Expose-Headers', 'x-supabase-api-version')
  if (req.method === 'OPTIONS') return responder(res, 204)
  const url = new URL(req.url, BASE)
  try {
    if (url.pathname === '/auth/v1/.well-known/jwks.json') return responder(res, 200, { keys: [publicaJwk] })
    if (url.pathname === '/auth/v1/health') return responder(res, 200, { ok: true })

    if (url.pathname === '/auth/v1/token' && req.method === 'POST') {
      const corpo = await lerCorpo(req)
      const tipo = url.searchParams.get('grant_type')
      if (tipo === 'id_token') {
        // id_token falso do seletor de conta: base64url(JSON {email, name})
        let dados
        try { dados = JSON.parse(Buffer.from(String(corpo.id_token).split('.')[1] ?? '', 'base64url').toString('utf8')) } catch { dados = null }
        if (!dados?.email) return erro(res, 400, 'bad_id_token', 'id_token inválido')
        const u = await usuarioPorEmail(dados.email, dados.name ?? dados.email)
        console.log(`[auth] login google ${dados.email}`)
        return responder(res, 200, await emitirSessao(u))
      }
      if (tipo === 'refresh_token') {
        const uid = refresh[corpo.refresh_token]
        if (!uid) return erro(res, 400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found')
        delete refresh[corpo.refresh_token]
        const u = await usuarioPorId(uid)
        if (!u) return erro(res, 400, 'user_not_found', 'User not found')
        return responder(res, 200, await emitirSessao(u))
      }
      return erro(res, 400, 'unsupported_grant_type', `grant_type não suportado no laboratório: ${tipo}`)
    }

    if (url.pathname === '/auth/v1/user' && req.method === 'GET') {
      const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '')
      try {
        const { payload } = await jwtVerify(token, publica, { issuer: ISS, audience: 'authenticated' })
        const u = await usuarioPorId(payload.sub)
        if (!u) return erro(res, 404, 'user_not_found', 'User not found')
        return responder(res, 200, objetoUsuario(u))
      } catch {
        return erro(res, 401, 'bad_jwt', 'invalid JWT')
      }
    }

    if (url.pathname === '/auth/v1/logout') return responder(res, 204)

    // Só do laboratório: sessão de um usuário que já existe, para o simulador de clientes
    // chamar a api em nome da loja (o canal WhatsApp/iFood). Não cria usuário.
    if (url.pathname === '/laboratorio/sessao' && req.method === 'POST') {
      const corpo = await lerCorpo(req)
      const u = corpo.user_id ? await usuarioPorId(corpo.user_id) : null
      if (!u) return erro(res, 404, 'user_not_found', 'usuário não existe')
      return responder(res, 200, await emitirSessao(u))
    }

    // Qualquer outra rota do GoTrue não existe no laboratório: o app que pedir isso é um achado.
    console.log(`[auth] rota não emulada: ${req.method} ${url.pathname}`)
    return erro(res, 501, 'nao_emulado', `rota não emulada no laboratório: ${url.pathname}`)
  } catch (e) {
    console.error('[auth] erro', e.message)
    return erro(res, 500, 'erro_interno', e.message)
  }
})

servidor.listen(PORTA, '127.0.0.1', () => console.log(`[auth] Supabase Auth local em ${BASE} (estado em ${ESTADO})`))
