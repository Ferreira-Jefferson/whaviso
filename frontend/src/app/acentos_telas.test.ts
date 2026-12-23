// cida-r1-p3-acentos: texto de tela nunca sai sem acento ("Enderecos", "Ultimo pedido", "salao",
// "comecar", "Secoes", "Novo lancamento"). O teste lê as strings e o texto JSX do front (não os
// comentários, nem identificadores) e falha ao achar uma palavra da lista sem acento.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const RAIZ = join(__dirname, '..')

function arquivos(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) {
      if (nome !== '_generated' && nome !== 'qa' && nome !== 'dev') arquivos(p, acc)
    } else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome)) acc.push(p)
  }
  return acc
}

const semComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;,{(])\/\/.*$/gm, '$1')

// `${...}` de um template literal é código, não texto de tela (aceita um nível de chaves aninhadas).
const INTERPOLACAO = /\$\{((?:[^{}]|\{[^{}]*\})*)\}/g

/** Textos que o dono lê: literais com espaço ou iniciados em maiúscula, e texto solto de JSX. */
function textosDeTela(codigo: string): string[] {
  const saida: string[] = []
  for (const m of codigo.matchAll(/'([^'\\\n]*)'|"([^"\\\n]*)"|`([^`\\]*)`/g)) {
    // Os textos entre aspas dentro da interpolação continuam conferidos, um a um.
    for (const i of (m[3] ?? '').matchAll(INTERPOLACAO)) saida.push(...textosDeTela(i[1] ?? ''))
    const t = m[1] ?? m[2] ?? m[3]?.replace(INTERPOLACAO, '§') ?? ''
    if (/^[@./]/.test(t) || /^[a-z0-9_:.-]+$/.test(t) || /^(GET|POST|PUT|PATCH|DELETE) \//.test(t)) continue // import, caminho, chave, endpoint
    if (/\s/.test(t) || /^[A-Z]/.test(t)) saida.push(t)
  }
  for (const m of codigo.matchAll(/>([^<>{}\n]+)</g)) saida.push(m[1] ?? '')
  return saida
}

// Palavra sem acento que em português leva acento. Só entram palavras que nunca são inglês
// nem código: o falso positivo custa mais que a palavra que ficou de fora.
const SEM_ACENTO = [
  'Enderecos?', 'Ultimos?', 'Ultimas?', 'salao', 'comecar', 'Secoes', 'Secao', 'lancamentos?',
  'nao', 'voce', 'voces', 'Codigos?', 'Cardapios?', 'Pagina', 'Atencao', 'Descricao', 'Configuracoes',
  'Configuracao', 'Notificacoes', 'Notificacao', 'Inicio', 'Servicos?', 'Usuarios?', 'Numeros?',
  'Opcoes', 'Opcao', 'Excecoes', 'Promocoes', 'Avaliacoes', 'Relatorios?', 'Observacoes', 'Situacao',
  'Informacoes', 'Informacao', 'ate', 'esta', 'tambem', 'Alem',
]
// "ate" e "esta" são palavras válidas sem acento em outros sentidos: só contam em frases
// conhecidas. As outras acima valem sozinhas.
const AMBIGUAS = new Set(['ate', 'esta'])
const SOZINHAS = SEM_ACENTO.filter((p) => !AMBIGUAS.has(p))
const REGEX = new RegExp(`(^|[^\\p{L}_-])(${SOZINHAS.join('|')})(?![\\p{L}_-])`, 'u')
const FRASES = [/\bate (as|o|a|\d)/, /\bAte (as|o|a|\d)/, /\besta (em|sem|aberta|fechada|pronto)/]

describe('textos de tela com acento', () => {
  const FONTES = arquivos(RAIZ).map((p) => ({ p, textos: textosDeTela(semComentarios(readFileSync(p, 'utf8'))) }))

  it('nenhum texto de tela traz palavra comum sem acento', () => {
    const achados: string[] = []
    for (const { p, textos } of FONTES) {
      for (const t of textos) {
        const m = REGEX.exec(t)
        if (m) achados.push(`${p.slice(RAIZ.length + 1)}: "${t.slice(0, 80)}" (${m[2]})`)
        else if (FRASES.some((f) => f.test(t))) achados.push(`${p.slice(RAIZ.length + 1)}: "${t.slice(0, 80)}"`)
      }
    }
    expect(achados).toEqual([])
  })

  it('o detector pega os exemplos da trilha', () => {
    for (const ruim of ['Enderecos', 'Ultimo pedido', 'abrir o salao', 'comecar agora', 'Secoes de contas a pagar', 'Novo lancamento']) {
      expect(REGEX.test(ruim)).toBe(true)
    }
    for (const bom of ['Endereços', 'Último pedido', 'Salão', 'Começar', 'Seções de contas a pagar', 'Novo lançamento']) {
      expect(REGEX.test(bom)).toBe(false)
    }
  })

  it('ignora o código de ${...} e acusa o texto em volta e o texto de dentro', () => {
    const acusados = (codigo: string) => textosDeTela(codigo).filter((t) => REGEX.test(t))
    expect(acusados('`Ver lançamentos (${linha.lancamentos.length})`')).toEqual([])
    expect(acusados('`${base}/lancamentos`')).toEqual([])
    expect(acusados('`Ver lancamentos (${n})`')).toEqual(['Ver lancamentos (§)'])
    expect(acusados('`Total: ${n > 0 ? "Novo lancamento" : ""}`')).toEqual(['Novo lancamento'])
  })
})
