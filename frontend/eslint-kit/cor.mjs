// Cor escrita fora dos tokens do index.css.
import { chaveDe, classesDe, normalizarHex, paraCadaTexto, relator, TOKENS_DE_COR } from './comum.mjs'

const UTILITARIOS = '(?:text|bg|border(?:-[trblxyse])?|ring(?:-offset)?|fill|stroke|from|via|to|outline|decoration|accent|caret|divide|placeholder|shadow)'
const PALETA = '(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)'
const COR_DO_TAILWIND = new RegExp(`^${UTILITARIOS}-(?:${PALETA}-\\d{2,3}|white|black)(?:\\/.+)?$`)
const COR_ARBITRARIA = new RegExp(`^${UTILITARIOS}-\\[(?:color:)?(#|rgba?\\(|hsla?\\(|oklch\\(|oklab\\(|color-mix\\()`)
const HEX = /(?<![\w&#/])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g
const FUNCAO = /(?<![\w-])(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab)\(\s*[\d.][^)]*\)/g
const CHAVE_DE_COR = /(colou?r|^cor|Cor|COR|fill|stroke|background|shadow|^border)/
const NOME_DE_COR = /^(white|black|red|green|blue|yellow|orange|gray|grey|purple|pink)$/i

const COMO_USAR = 'Use um token de src/index.css: classe (bg-cartao, text-tinta, text-tinta-2, border-linha, bg-salvia) ou var(--color-...) em style e SVG.'

function sugestao(hex) {
  const token = TOKENS_DE_COR.get(normalizarHex(hex))
  if (!token) return ''
  return token.startsWith('primaria') || token === 'sobre-primaria'
    ? ` Este valor é a cor da marca: use var(--cor-${token}) ou as classes salvia.`
    : ` Este valor é o token "${token}": use a classe *-${token} ou var(--color-${token}).`
}

export default {
  meta: { type: 'problem', docs: { description: 'Cor fora dos tokens do kit.' } },
  create(context) {
    const relatar = relator(context)
    return paraCadaTexto((texto, node) => {
      let resto = texto
      for (const { token, base } of classesDe(texto)) {
        if (COR_DO_TAILWIND.test(base)) {
          relatar(node, `Cor padrão do Tailwind "${token}". ${COMO_USAR} Para fundo ao passar o ponteiro use hover:bg-papel-2.`)
        } else if (COR_ARBITRARIA.test(base) && !/^[^[]+\[color-mix\([^\]]*var\(--color-/.test(base)) {
          relatar(node, `Cor arbitrária "${token}". ${COMO_USAR}`)
          resto = resto.replace(token, ' ')
        }
      }
      for (const m of resto.matchAll(HEX)) {
        // "#1041" é código de pedido: só conta como cor com letra, 6+ dígitos ou num lugar de cor.
        const lugarDeCor = CHAVE_DE_COR.test(chaveDe(node)) || /(colou?r|background|border|fill|stroke|shadow)[\w-]*\s*:[^;]*$/i.test(resto.slice(0, m.index))
        const pareceCor = /[a-fA-F]/.test(m[1]) || m[1].length >= 6
        if (!lugarDeCor && !(pareceCor && (m[1].length >= 6 || resto.trim() === m[0]))) continue
        relatar(node, `Cor solta "${m[0]}".${sugestao(m[1])} ${COMO_USAR}`)
      }
      for (const m of resto.matchAll(FUNCAO)) {
        relatar(node, `Cor solta "${m[0]}". ${COMO_USAR} Para sombra use shadow-cartao, shadow-elevado, shadow-flutuante ou shadow-janela.`)
      }
      if (NOME_DE_COR.test(texto) && CHAVE_DE_COR.test(chaveDe(node))) relatar(node, `Cor solta "${texto}". ${COMO_USAR}`)
    })
  },
}
