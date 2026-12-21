// Gera o mapa em trilha das personas a partir de docs/qa/personas/trilha/*.json.
// Uso (da raiz do repo): node backend/scripts/personas/trilha-mapa/gerar.mjs [saida.html]
// Padrão de saída: .claude/trilha-mapa/index.html (entrega descartável; a fonte fica aqui).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { estadoDaPersona } from './fases.mjs'

const aqui = dirname(fileURLToPath(import.meta.url))
const raiz = resolve(aqui, '../../../..')
// TRILHA_DIR troca a pasta das trilhas (testes com JSON de exemplo).
const pasta = process.env.TRILHA_DIR ? resolve(process.env.TRILHA_DIR) : join(raiz, 'docs/qa/personas/trilha')
// Donos primeiro, depois a equipe de loja e por último o admin da plataforma.
const ordem = ['cida', 'kenji', 'patricia', 'marcos', 'joana', 'tania', 'diego', 'helena']

const personas = ordem
  .filter((p) => existsSync(join(pasta, `${p}.json`)))
  .map((p) => JSON.parse(readFileSync(join(pasta, `${p}.json`), 'utf8')))

// A cor vem pronta, com a trava de fase (fases.mjs): o mapa não decide sozinho.
for (const p of personas) {
  const est = estadoDaPersona(p)
  p.fase_aberta = est.faseAberta
  for (const e of p.estacoes) Object.assign(e, est.etapas.get(e.id))
}

// Perguntas da revisão: número -> título em negrito de docs/qa/personas/revisao-perguntas.md.
const perguntas = {}
const arqPerguntas = join(raiz, 'docs/qa/personas/revisao-perguntas.md')
if (existsSync(arqPerguntas)) {
  for (const l of readFileSync(arqPerguntas, 'utf8').split(/\r?\n/)) {
    const m = /^(\d+)\.\s+\*\*(.+?)\*\*/.exec(l)
    if (m) perguntas[m[1]] = m[2].replace(/:$/, '')
  }
}

// O JSON vai dentro de um <script>: "<" vira < para nenhum texto fechar a tag.
const dados = JSON.stringify({ personas, perguntas }).replace(/</g, '\\u003c')
const modelo = readFileSync(join(aqui, 'modelo.html'), 'utf8')
if (!modelo.includes('/*__DADOS__*/null')) throw new Error('modelo.html sem o marcador /*__DADOS__*/null')
if (!modelo.includes('/*__REVISAO__*/')) throw new Error('modelo.html sem o marcador /*__REVISAO__*/')
// As regras da revisão vivem em revisao.mjs (testadas); aqui entram como texto, sem "export".
const regras = readFileSync(join(aqui, 'revisao.mjs'), 'utf8').replace(/^export /gm, '')
const html = modelo.replace('/*__DADOS__*/null', () => dados).replace('/*__REVISAO__*/', () => regras)

const saida = resolve(raiz, process.argv[2] ?? '.claude/trilha-mapa/index.html')
mkdirSync(dirname(saida), { recursive: true })
writeFileSync(saida, html)
console.log(`mapa gerado: ${saida} (${personas.length} persona(s))`)
