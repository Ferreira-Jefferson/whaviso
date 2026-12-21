// Gerador do mapa de permissões (tema 5 da revisão de simplicidade). A api é a fonte: cada rota
// com `exigirPermissao('<chave>')` entra no mapa `METODO /caminho -> chave`. O front lê o mapa
// (frontend/src/shared/permissoes/_generated/mapa.ts) para esconder menu e botões que a api nega.
//
// Como lê: monta a app de verdade com um pool falso, pendura um hook `onRoute` em cada módulo e
// lê a etiqueta `permissaoExigida` que `exigirPermissao` põe na guarda. Nada toca o banco.
// `--check` regera em memória e compara com o disco (gate de CI), como o gen:contracts.
// Rode de backend/: `node --import tsx scripts/gen_permissoes/index.mjs [--check]`.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Chave falsa só para os módulos que a leem ao registrar rotas; o gerador não cifra nada.
process.env.MASTER_KEY ??= 'g'.repeat(32)

const AQUI = dirname(fileURLToPath(import.meta.url))
const API = resolve(AQUI, '../../apps/api/src')
const DESTINO = resolve(AQUI, '../../../frontend/src/shared/permissoes/_generated/mapa.ts')
const imp = (rel) => import(pathToFileURL(resolve(API, rel)).href)

const { construirApp } = await imp('app.ts')
const { MODULOS } = await imp('routes.ts')
const { envSchema } = await imp('env.ts')
const { CATALOGO, PAPEIS_LOJA, PAPEIS_CONSOLE, padraoPermite } = await imp('shared/tenant/catalogo.ts')

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
})
const poolFalso = { query: async () => { throw new Error('gen_permissoes nao usa o banco') } }

const rotas = new Map() // 'METODO /caminho' -> chave
const modulos = MODULOS.map((m) => ({
  prefixo: m.prefixo,
  plugin: async (app, opts) => {
    app.addHook('onRoute', (r) => {
      const guardas = [r.preHandler].flat().filter(Boolean)
      const chaves = guardas.map((g) => g.permissaoExigida).filter(Boolean)
      if (chaves.length === 0) return
      const metodos = [r.method].flat().filter((x) => x !== 'HEAD' && x !== 'OPTIONS')
      for (const metodo of metodos) {
        const caminho = r.url.replace(/^\/v1/, '').replace(/\/$/, '') || '/'
        rotas.set(`${metodo} ${caminho}`, chaves[chaves.length - 1])
      }
    })
    await m.plugin(app, opts)
  },
}))

const app = await construirApp({
  env, pool: poolFalso, logger: false, modulos,
  verificador: { verificar: async () => { throw new Error('gen') } },
})
await app.ready()
await app.close()

const ordenar = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
const chaves = CATALOGO.map((d) => [d.chave, d.escopo])
const padraoLoja = Object.fromEntries(PAPEIS_LOJA.map((p) => [p, CATALOGO.filter((d) => d.escopo === 'loja' && padraoPermite('loja', p, d.chave)).map((d) => d.chave).sort()]))
const padraoConsole = Object.fromEntries(PAPEIS_CONSOLE.map((p) => [p, CATALOGO.filter((d) => d.escopo === 'console' && padraoPermite('console', p, d.chave)).map((d) => d.chave).sort()]))

const lit = (o) => JSON.stringify(o, null, 2).replace(/"([A-Za-z_]+)":/g, '$1:').replace(/"/g, "'")
const texto =
`// GERADO POR backend/scripts/gen_permissoes a partir das rotas da api (exigirPermissao).
// NAO EDITAR A MAO: rode \`npm run gen:permissoes\` no backend.

/** Chave de permissão => escopo (loja ou console). */
export const ESCOPO_DA_CHAVE = ${lit(ordenar(Object.fromEntries(chaves)))} as const

export type ChavePermissao = keyof typeof ESCOPO_DA_CHAVE

/** Endpoint da api (sem o prefixo /v1) => chave que a api exige. Rota sem chave não entra. */
export const PERMISSAO_DO_ENDPOINT = ${lit(ordenar(Object.fromEntries(rotas)))} as const satisfies Record<string, ChavePermissao>

export type EndpointComPermissao = keyof typeof PERMISSAO_DO_ENDPOINT

/** Grade padrão de cada cargo da loja (a grade viva vem de GET /acessos/minhas; isto serve aos testes). */
export const PADRAO_DA_LOJA = ${lit(padraoLoja)} as const satisfies Record<string, readonly ChavePermissao[]>

/** Grade padrão de cada cargo do console da plataforma. */
export const PADRAO_DO_CONSOLE = ${lit(padraoConsole)} as const satisfies Record<string, readonly ChavePermissao[]>
`
if (process.argv.includes('--check')) {
  const atual = existsSync(DESTINO) ? readFileSync(DESTINO, 'utf8').replace(/\r\n/g, '\n') : ''
  if (atual !== texto) {
    console.error('Mapa de permissoes fora de sincronia. Rode `npm run gen:permissoes`.')
    process.exit(1)
  }
  console.log('Mapa de permissoes em sincronia.')
} else {
  mkdirSync(dirname(DESTINO), { recursive: true })
  writeFileSync(DESTINO, texto, 'utf8')
  console.log(`Mapa gerado: ${rotas.size} endpoints, ${chaves.length} chaves.`)
}
process.exit(0)
