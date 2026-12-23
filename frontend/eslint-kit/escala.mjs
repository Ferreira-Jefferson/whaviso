// Aviso: canto e sombra da escala padrão do Tailwind, que o kit substituiu por nomes próprios.
import { classesDe, paraCadaTexto, relator } from './comum.mjs'

export default {
  meta: { type: 'suggestion', docs: { description: 'Canto ou sombra da escala padrão, fora dos nomes do kit.' } },
  create(context) {
    const relatar = relator(context)
    return paraCadaTexto((texto, node) => {
      for (const { token, base } of classesDe(texto)) {
        if (/^rounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br))?-(?:xs|sm|md|lg|xl|2xl|3xl|4xl)$/.test(base)) {
          relatar(node, `Canto fora do kit: "${token}". Prefira rounded-card (12px), rounded-input (8px) ou rounded-pill.`)
        } else if (/^shadow-(?:2xs|xs|sm|md|lg|xl|2xl)$/.test(base)) {
          relatar(node, `Sombra fora do kit: "${token}". Prefira shadow-cartao, shadow-elevado, shadow-flutuante ou shadow-janela.`)
        }
      }
    })
  },
}
