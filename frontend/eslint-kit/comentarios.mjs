// Comentário que desliga a trava: `eslint-disable` sem nome de regra, ou `/* eslint kit/...: off */`.
// É um processador, não uma regra: o próprio comentário calaria o relato de uma regra.
// O `postprocess` roda depois dos comentários do ESLint, e nada no arquivo o desliga.
import tseslint from 'typescript-eslint'

const DESLIGA = /^\s*eslint-disable(-next-line|-line)?(?![\w-])([^]*)$/
const AJUSTA_KIT = /^\s*eslint\s[^]*\bkit\//

const SEM_REGRA = 'eslint-disable sem nome de regra desliga a trava do kit. Escreva o nome da regra. Nas regras do kit, use kit-excecao: <motivo>.'
const DO_KIT = 'Não ajuste as regras do kit por comentário. Escreva na linha: kit-excecao: <motivo>.'

export function motivoDaRecusa({ type, value }) {
  if (type === 'Block' && AJUSTA_KIT.test(value)) return DO_KIT
  const m = DESLIGA.exec(value)
  if (!m) return null
  // Comentário de linha só desliga com -line ou -next-line.
  if (type === 'Line' && !m[1]) return null
  const regras = m[2].split(/\s-{2,}\s/)[0].replace(/[\s,]/g, '')
  return regras ? null : SEM_REGRA
}

const achados = new Map()

export default {
  meta: { name: 'kit/comentarios' },
  supportsAutofix: true,
  preprocess(texto, arquivo) {
    achados.delete(arquivo)
    if (!texto.includes('eslint')) return [texto]
    try {
      const { ast } = tseslint.parser.parseForESLint(texto, { filePath: arquivo, comment: true, loc: true, range: true, jsx: /x$/.test(arquivo) })
      achados.set(
        arquivo,
        ast.comments.flatMap((c) => {
          const message = motivoDaRecusa(c)
          if (!message) return []
          return [{ ruleId: 'kit/disable-sem-regra', severity: 2, message, line: c.loc.start.line, column: c.loc.start.column + 1 }]
        }),
      )
    } catch {
      // Arquivo que não se lê: o próprio lint acusa o erro de sintaxe.
    }
    return [texto]
  },
  postprocess(listas, arquivo) {
    const extras = achados.get(arquivo) ?? []
    achados.delete(arquivo)
    return [...listas.flat(), ...extras].sort((a, b) => a.line - b.line || a.column - b.column)
  },
}
