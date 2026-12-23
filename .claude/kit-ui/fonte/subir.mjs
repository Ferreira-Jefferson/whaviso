// Sobe ou derruba os processos do laboratório comum, soltos do shell. Chamado pelo lab.sh.
// Uso: node subir.mjs <subir|parar> <pasta-temporaria>
import { spawn, execFileSync } from 'node:child_process'
import { openSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [acao, T] = process.argv.slice(2)
const arqPids = join(T, 'pids.json')
const matar = () => {
  if (!existsSync(arqPids)) return
  for (const p of JSON.parse(readFileSync(arqPids, 'utf8'))) {
    try { execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); console.log(`parado ${p.nome} (PID ${p.pid})`) } catch { /* já caiu */ }
  }
  writeFileSync(arqPids, '[]')
}
matar()
if (acao === 'parar') process.exit(0)

const AQUI = fileURLToPath(new URL('.', import.meta.url))
const RAIZ = join(AQUI, '../../..')
const BACK = join(RAIZ, 'backend')
const VITE = join(RAIZ, 'frontend/node_modules/vite/bin/vite.js')
const DB = '127.0.0.1:54399/whaviso_enxame'
// Ambiente limpo de qualquer variável do app: os .env apontam para o cloud.
const limpo = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(VITE_|SUPABASE|DATABASE|API_|ZAP_|META_|ASAAS_|POSTGRES)/i.test(k)))
const authUrl = 'http://127.0.0.1:54610'

const api = (porta, front) => ({
  NODE_ENV: 'development', PORT: String(porta), HOST: '127.0.0.1', LABORATORIO_PERSONAS: '1',
  DATABASE_URL: `postgresql://whaviso_api:whaviso_api_dev@${DB}`, SUPABASE_URL: authUrl, APP_URL: `http://localhost:${front}`,
  MASTER_KEY: 'laboratorio-personas-chave-mestra-local-0001', LLM_MASTER_KEY: 'laboratorio-personas-chave-llm-local-0001',
  FISCAL_MASTER_KEY: 'laboratorio-personas-chave-fiscal-local-0001', ASAAS_AMBIENTE: 'sandbox', ASAAS_WALLET_ID: 'wallet-laboratorio',
  ASAAS_WEBHOOK_TOKEN: 'laboratorio-personas-token-webhook-asaas-0001', RATE_LIMIT_DESLIGADO: 'true', LOG_LEVEL: 'warn',
})
const front = (apiPorta) => ({
  VITE_API_URL: `http://127.0.0.1:${apiPorta}`, VITE_SUPABASE_URL: authUrl, VITE_SUPABASE_PUBLISHABLE_KEY: 'laboratorio-personas',
  VITE_GOOGLE_CLIENT_ID: 'laboratorio-personas.apps.googleusercontent.com',
  VITE_META_APP_ID: '', VITE_META_CONFIG_ID: '', VITE_META_GRAPH_VERSION: '',
})

const pids = []
const soltar = (nome, porta, cwd, args, env) => {
  const log = openSync(join(T, 'logs', `${nome}.log`), 'w')
  const p = spawn(process.execPath, args, { cwd, env: { ...limpo, ...env }, detached: true, stdio: ['ignore', log, log], windowsHide: true })
  p.unref()
  pids.push({ nome, porta, pid: p.pid })
  writeFileSync(arqPids, JSON.stringify(pids))
}
const espera = async (url) => {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(url)).status === 200) return true } catch { /* subindo */ }
    await new Promise((r) => setTimeout(r, 1000))
  }
  console.log(`!! sem resposta: ${url}`)
  return false
}

writeFileSync(join(T, 'estado/auth_refresh.json'), '{}')
soltar('auth', 54610, BACK, ['scripts/personas/auth_local.mjs'], { PERSONAS_AUTH_PORTA: '54610', PERSONAS_DB_URL: `postgresql://postgres:personas_dev@${DB}`, PERSONAS_ESTADO: join(T, 'estado') })
await espera(`${authUrl}/auth/v1/health`)
soltar('api-antes', 3641, join(BACK, 'apps/api'), ['--import', 'tsx', 'src/server.ts'], api(3641, 5411))
await espera('http://127.0.0.1:3641/healthz')
soltar('api-agora', 3642, join(BACK, 'apps/api'), ['--import', 'tsx', 'src/server.ts'], api(3642, 5412))
await espera('http://127.0.0.1:3642/healthz')

const snap = join(T, 'snap/frontend')
console.log('>> build do front antes')
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'], { cwd: snap, env: { ...limpo, ...front(3641) }, stdio: ['ignore', 'inherit', 'inherit'] })
soltar('front-antes', 5411, snap, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5411', '--strictPort'], front(3641))
await espera('http://localhost:5411/')
soltar('front-agora', 5412, join(RAIZ, 'frontend'), [VITE, '--config', join(AQUI, 'vite.agora.mjs'), '--port', '5412', '--strictPort'],
  { ...front(3642), LAB_VITE_CACHE: join(T, 'vite-cache') })
await espera('http://localhost:5412/')
execFileSync(process.execPath, [join(AQUI, 'extras.mjs')], { env: limpo, stdio: 'inherit' })
for (const p of pids) console.log(`${p.nome}: porta ${p.porta}, PID ${p.pid}`)
