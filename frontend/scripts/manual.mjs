// Gera public/manual-whaviso.pdf com os textos do Guia. Uso: npm run manual:pdf
// Precisa do Chrome ou do Edge instalado (ou de CHROME=<caminho>). Não instala nada.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createServer } from 'vite'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const NAVEGADORES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const navegador = NAVEGADORES.find((c) => c && existsSync(c))
if (!navegador) throw new Error('Chrome ou Edge não encontrado. Informe o caminho em CHROME.')

const vite = await createServer({ root: RAIZ, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { dadosDoManual } = await vite.ssrLoadModule('/src/app/manual_dados.ts')
const dados = dadosDoManual()
await vite.close()

const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const css = readFileSync(join(RAIZ, 'scripts/manual.css'), 'utf8')
const fonte = (nome, arquivo, peso) =>
  `@font-face { font-family: ${nome}; font-weight: ${peso}; src: url('${pathToFileURL(join(RAIZ, 'node_modules', arquivo))}'); }`
const fontes = [
  fonte('Karla', '@fontsource/karla/files/karla-latin-400-normal.woff2', 400),
  fonte('Karla', '@fontsource/karla/files/karla-latin-700-normal.woff2', 700),
  fonte('Lora', '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2', '400 700'),
].join('\n')

// Cada bloco é uma entrada do índice. `nivel` 1 abre capítulo; 2 é assunto dentro dele.
const blocos = []
const bloco = (nivel, titulo, html) => blocos.push({ id: `s${blocos.length + 1}`, nivel, titulo, html })

bloco(1, 'Como usar este manual', (id) => `<section class="capitulo" id="${id}"><h2>Como usar este manual</h2>
<p>Procure o assunto no índice. Toque no título para ir à página.</p>
<p>O capítulo Todas as telas mostra para que serve cada tela. Os outros capítulos explicam ${esc(new Intl.ListFormat('pt-BR').format(dados.capitulos.map((c) => c.nome)))} em detalhe.</p>
<p>O menu mostra só as telas do seu cargo. Se você não vê uma tela ou um botão, fale com o dono da loja.</p>
<p>No sistema, toque em Guia, no alto da tela. O Guia responde perguntas e mostra onde tocar.</p></section>`)
bloco(1, 'Todas as telas', (id) => `<section class="capitulo" id="${id}"><h2>Todas as telas</h2>${dados.areas
  .map((a) => `<h3>${esc(a.nome)}</h3><dl>${a.telas.map((t) => `<div><dt>${esc(t.nome)}</dt><dd>${esc(t.descricao)}</dd></div>`).join('')}</dl>`)
  .join('')}</section>`)
for (const c of dados.capitulos) {
  bloco(1, c.nome, (id) => `<section class="capitulo" id="${id}"><h2>${esc(c.nome)}</h2><p>${esc(c.resumo)}</p>
<h3>Partes da tela</h3><dl>${c.partes.map((p) => `<div><dt>${esc(p.titulo)}</dt><dd>${esc(p.oQueE)} <span class="apoio">${esc(p.quandoUsar)}</span></dd></div>`).join('')}</dl>
<h3>Passo a passo</h3></section>`)
  for (const t of c.tarefas) {
    bloco(2, t.titulo, (id) => `<section class="tarefa" id="${id}"><h4>${esc(t.titulo)}</h4><p class="apoio">Quem faz: ${esc(t.quem)}.</p>
<ol>${t.passos.map((p) => `<li>${esc(p.texto)}${p.seFaltar ? `<br><span class="apoio">Não achou? ${esc(p.seFaltar)}</span>` : ''}</li>`).join('')}</ol></section>`)
  }
}

const pasta = mkdtempSync(join(tmpdir(), 'manual-'))
/** Imprime a capa com o índice e todos os blocos. */
function imprimir(paginas) {
  const indice = blocos
    .map((b) => `<li class="n${b.nivel}"><a href="#${b.id}"><span>${esc(b.titulo)}</span><span>${paginas.get(b.id) ?? '00'}</span></a></li>`)
    .join('')
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Manual do Whaviso</title><style>${fontes}\n${css}</style></head>
<body><h1>Manual do Whaviso</h1><p class="apoio">Guia de uso do sistema, por tela.</p><ul class="indice">${indice}</ul>${blocos.map((b) => b.html(b.id)).join('')}</body></html>`
  const entrada = join(pasta, 'manual.html')
  const saida = join(pasta, 'manual.pdf')
  writeFileSync(entrada, html)
  execFileSync(navegador, [
    '--headless=new', '--disable-gpu', '--allow-file-access-from-files', `--user-data-dir=${join(pasta, 'perfil')}`,
    '--no-pdf-header-footer', '--generate-pdf-document-outline', `--print-to-pdf=${saida}`, pathToFileURL(entrada).href,
  ], { stdio: 'ignore', timeout: 60_000 })
  return readFileSync(saida)
}

/** Página de cada bloco, lida dos destinos dos links dentro do PDF. */
function lerPaginas(pdf) {
  const texto = pdf.toString('latin1')
  // As folhas aparecem no arquivo na ordem das páginas.
  const folhas = [...texto.matchAll(/(\d+) 0 obj\s*<<\/Type \/Page\s/g)].map((m) => m[1])
  const paginas = new Map([...texto.matchAll(/\/(s\d+) \[(\d+) 0 R \/XYZ/g)].map((m) => [m[1], folhas.indexOf(m[2]) + 1]))
  if (blocos.some((b) => !paginas.get(b.id))) throw new Error('Não achei a página de todos os assuntos no PDF.')
  return { paginas, total: folhas.length }
}

// O navegador não numera o índice: a primeira impressão descobre as páginas e a segunda escreve os números.
const { paginas, total } = lerPaginas(imprimir(new Map()))
const pdf = imprimir(paginas)
if (JSON.stringify([...lerPaginas(pdf).paginas]) !== JSON.stringify([...paginas])) throw new Error('As páginas mudaram entre as duas impressões.')
rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })

writeFileSync(join(RAIZ, 'public/manual-whaviso.pdf'), pdf)
// O teste src/app/manual.test.ts confere este resumo: texto mudou e o PDF não, o teste falha.
writeFileSync(join(RAIZ, 'scripts/manual.sha256'), `${createHash('sha256').update(JSON.stringify(dados)).digest('hex')}\n`)
console.log(`public/manual-whaviso.pdf: ${total} páginas, ${Math.round(pdf.length / 1024)} KB`)
