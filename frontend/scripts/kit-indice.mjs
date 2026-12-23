// Gera o índice da biblioteca dentro de GUIA-UI.md a partir dos cabeçalhos @peca de src/shared/ui,
// e copia para o guia os modelos de tela de src/app/kit/modelos (que o tsc e o lint conferem).
//
//   npm run kit:indice              atualiza o guia
//   npm run kit:indice -- --conferir  não grava: falha se o guia está velho ou falta cabeçalho
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const PASTA_UI = join(RAIZ, 'src/shared/ui')
const PASTA_MODELOS = join(RAIZ, 'src/app/kit/modelos')
const GUIA = join(RAIZ, 'GUIA-UI.md')
const CAMPOS = ['peca', 'use', 'nao', 'exemplo']

const ler = (caminho) => readFileSync(caminho, 'utf8').replace(/\r\n/g, '\n')
// Ordem por código de caractere: igual em qualquer máquina, para não gerar conflito entre agentes.
const ordenar = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** Cabeçalhos de um arquivo: cada bloco `/** ... *\/` que tem @peca. */
function cabecalhos(texto) {
  const achados = []
  for (const [, corpo] of texto.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
    const campos = {}
    let atual = null
    for (const linha of corpo.split('\n').map((l) => l.replace(/^\s*\*? ?/, '').trim())) {
      const marca = /^@(\w+)\s*(.*)$/.exec(linha)
      if (marca && CAMPOS.includes(marca[1])) {
        atual = marca[1]
        campos[atual] = marca[2]
      } else if (atual && linha) campos[atual] = `${campos[atual]} ${linha}`.trim()
    }
    if (campos.peca) achados.push(campos)
  }
  return achados
}

/** Componentes exportados pelo barrel: nome em PascalCase, sem contar tipos, hooks e constantes. */
function exportadas(barrel) {
  const nomes = new Map()
  for (const [, lista, origem] of barrel.matchAll(/export\s*\{([^}]*)\}\s*from\s*'\.\/([^']+)'/g)) {
    for (const item of lista.split(',').map((i) => i.trim())) {
      if (/^[A-Z]\w*[a-z]\w*$/.test(item) && !item.includes('_')) nomes.set(item, origem)
    }
  }
  return nomes
}

function gerar() {
  const erros = []
  const pecas = new Map()
  const arquivos = readdirSync(PASTA_UI)
    .filter((n) => /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n))
    .sort(ordenar)
  const noBarrel = exportadas(ler(join(PASTA_UI, 'index.ts')))

  for (const arquivo of arquivos) {
    const texto = ler(join(PASTA_UI, arquivo))
    for (const c of cabecalhos(texto)) {
      for (const campo of ['use', 'nao', 'exemplo']) {
        if (!c[campo]) erros.push(`${arquivo}: o cabeçalho de ${c.peca} não tem @${campo}.`)
      }
      if (pecas.has(c.peca)) erros.push(`${arquivo}: @peca ${c.peca} repetida.`)
      pecas.set(c.peca, { ...c, arquivo })
    }
    // Componente que o barrel não exporta é peça escondida: ninguém acha.
    for (const [, nome] of texto.matchAll(/^export (?:default )?(?:function|const) ([A-Z]\w*[a-z]\w*)\b/gm)) {
      if (arquivo.endsWith('.tsx') && !noBarrel.has(nome)) erros.push(`${arquivo}: ${nome} não está no index.ts.`)
    }
  }
  for (const [nome, origem] of noBarrel) {
    if (!pecas.has(nome)) erros.push(`${origem}: a peça exportada ${nome} não tem cabeçalho @peca.`)
  }

  const nomes = [...pecas.keys()].sort(ordenar)
  const indice = [
    `${nomes.length} peças. Importe de \`@/shared/ui\`. O código de cada uma está em \`src/shared/ui/\`.`,
    '',
    ...nomes.map((n) => {
      const p = pecas.get(n)
      return `- **${n}** (\`${p.arquivo}\`): ${p.use} Não: ${p.nao} Ex.: \`${p.exemplo}\``
    }),
  ].join('\n')

  let modelos = []
  try {
    modelos = readdirSync(PASTA_MODELOS).filter((n) => n.endsWith('.tsx')).sort(ordenar)
  } catch {
    erros.push('src/app/kit/modelos não existe.')
  }
  const blocos = modelos
    .map((n) => `### ${n.replace('.tsx', '')} (\`src/app/kit/modelos/${n}\`)\n\n\`\`\`tsx\n${ler(join(PASTA_MODELOS, n)).trimEnd()}\n\`\`\``)
    .join('\n\n')

  return { erros, secoes: { indice, modelos: blocos } }
}

function preencher(guia, secoes) {
  let novo = guia
  for (const [nome, conteudo] of Object.entries(secoes)) {
    const inicio = `<!-- ${nome}:inicio (gerado por npm run kit:indice, não edite) -->`
    const fim = `<!-- ${nome}:fim -->`
    const de = novo.indexOf(inicio)
    const ate = novo.indexOf(fim)
    if (de < 0 || ate < de) throw new Error(`GUIA-UI.md sem os marcadores de ${nome}.`)
    novo = `${novo.slice(0, de + inicio.length)}\n\n${conteudo}\n\n${novo.slice(ate)}`
  }
  return novo
}

const conferir = process.argv.includes('--conferir')
const { erros, secoes } = gerar()
const guia = ler(GUIA)
const novo = preencher(guia, secoes)

if (conferir && novo !== guia) erros.push('O índice do GUIA-UI.md está velho. Rode: npm run kit:indice')
if (!conferir && novo !== guia) writeFileSync(GUIA, novo)

if (erros.length > 0) {
  console.error(erros.join('\n'))
  process.exit(1)
}
console.log(conferir ? 'Guia em dia.' : 'GUIA-UI.md atualizado.')
