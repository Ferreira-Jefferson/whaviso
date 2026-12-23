// Tamanho de letra, sombra, canto e espaçamento escritos à mão. Medida de layout (grid, w, h, top) fica de fora.
import { chaveDe, classesDe, paraCadaTexto, relator } from './comum.mjs'

const FAMILIAS = [
  [/^text-\[(?:length:)?(?:\d|\.\d|calc\(|clamp\()/, 'Tamanho de letra', 'Use text-mini (11px), text-xs, text-miudo (13px), text-sm, text-base, text-lg, text-xl ou text-2xl.'],
  [/^(?:leading|tracking)-\[/, 'Entrelinha ou espaço entre letras', 'Use a escala: leading-tight/snug/normal, tracking-tight/wide/wider.'],
  [/^(?:drop-)?shadow-\[(?!var\(--shadow-)/, 'Sombra', 'Use shadow-cartao, shadow-elevado, shadow-marcador, shadow-flutuante ou shadow-janela.'],
  [/^rounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br))?-\[(?!var\(--radius-|calc\(var\(--radius-|inherit)/, 'Canto', 'Use rounded-card (12px), rounded-input (8px) ou rounded-pill.'],
  [/^(?:p|m)[trblxyse]?-\[|^(?:gap|space)(?:-[xy])?-\[/, 'Espaçamento', 'Use a escala de espaçamento (p-2 = 8px, p-1.5 = 6px, p-2.5 = 10px, gap-3 = 12px).'],
]
const CSS_EM_TEXTO = /(?<![\w-])(font-size|font|box-shadow|border-radius)\s*:\s*[^;"']*\d(?:px|rem|em)\b/g
const PROPRIEDADES = { fontSize: 'Use as classes text-mini a text-2xl.', boxShadow: 'Use as classes shadow-*.', borderRadius: 'Use as classes rounded-card, rounded-input ou rounded-pill.' }

export default {
  meta: { type: 'problem', docs: { description: 'Medida de letra, sombra, canto ou espaçamento fora da escala.' } },
  create(context) {
    const relatar = relator(context)
    const textos = paraCadaTexto((texto, node) => {
      for (const { token, base } of classesDe(texto)) {
        // env(safe-area-inset-*) não tem nome na escala e é obrigatório no iPhone.
        if (base.includes('safe-area-inset')) continue
        const familia = FAMILIAS.find(([re]) => re.test(base))
        if (familia) relatar(node, `${familia[1]} arbitrário: "${token}". ${familia[2]}`)
      }
      for (const m of texto.matchAll(CSS_EM_TEXTO)) {
        relatar(node, `CSS escrito à mão em texto ("${m[1]}"). Use as classes do kit no HTML gerado (text-mini, shadow-cartao, rounded-pill) em vez de style em string.`)
      }
      const chave = chaveDe(node)
      if (chave in PROPRIEDADES && /\d(px|rem|em)\b/.test(texto)) relatar(node, `${chave} solto em style: "${texto}". ${PROPRIEDADES[chave]}`)
    })
    return {
      ...textos,
      Property(node) {
        const chave = node.key.name
        if (chave in PROPRIEDADES && node.value.type === 'Literal' && typeof node.value.value === 'number' && node.value.value !== 0) {
          relatar(node, `${chave} solto em style: ${node.value.value}. ${PROPRIEDADES[chave]}`)
        }
      },
    }
  },
}
