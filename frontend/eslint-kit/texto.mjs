// Cor viva (feita para fundo, borda e ícone) usada em texto.
// `regraDeTexto(false)` dá os erros certos; `regraDeTexto(true)` dá os casos que a regra não decide.
import { atributo, classesDe, classesDoElemento, nomeJsx, paraCadaTexto, relator } from './comum.mjs'

const VIVA = /^text-(ambar|dourado|folha|barro)(?:\/.+)?$/
const PECAS_DE_TEXTO = /^(MoneyText|Input|Textarea|Select|MoneyInput|PhoneInput|DateInput|input|textarea)$/

export function regraDeTexto(soDuvidas) {
  return {
    meta: { type: soDuvidas ? 'suggestion' : 'problem', docs: { description: 'Cor viva em texto.' } },
    create(context) {
      const relatar = relator(context)
      const icones = new Set(['svg', 'path', 'circle', 'rect', 'BellLogo'])
      const ehNomeDeIcone = (nome) => icones.has(nome) || /^(Icone?|icone?)$|(Icon|Icone)$/.test(nome)

      const soIcones = (filho) => {
        if (filho.type === 'JSXElement') return ehNomeDeIcone(nomeJsx(filho.openingElement.name))
        if (filho.type === 'JSXText') return !filho.value.trim()
        if (filho.type === 'JSXExpressionContainer') return soIcones(filho.expression)
        if (filho.type === 'JSXEmptyExpression') return true
        if (filho.type === 'ConditionalExpression') return soIcones(filho.consequent) && soIcones(filho.alternate)
        if (filho.type === 'LogicalExpression') return soIcones(filho.right)
        if (filho.type === 'Identifier') return /icon/i.test(filho.name)
        return false
      }

      const donoDoClassName = (node) => {
        for (let atual = node; atual.parent; atual = atual.parent) {
          if (atual.parent.type === 'JSXAttribute') return atual.parent.name.name === 'className' ? atual.parent.parent : null
        }
        return null
      }

      /** 'icone' (pode), 'texto' (erro) ou 'duvida' (aviso). */
      const classificar = (node, texto) => {
        const dono = donoDoClassName(node)
        if (!dono) {
          // Constante ou mapa de variantes: com fundo ou letra junto, é um selo ou rótulo com texto.
          return classesDe(texto).some((c) => /^(bg-|font-|text-(mini|xs|miudo|sm|base|lg|xl|\dxl)$)/.test(c.base)) ? 'texto' : 'duvida'
        }
        const nome = nomeJsx(dono.name)
        if (ehNomeDeIcone(nome)) return atributo(dono, 'aria-label') ? 'duvida' : 'icone'
        const elemento = dono.parent
        const filhos = (elemento.children ?? []).filter((f) => !(f.type === 'JSXText' && !f.value.trim()))
        if (!filhos.length) return PECAS_DE_TEXTO.test(nome) ? 'texto' : 'duvida'
        return filhos.every(soIcones) ? 'icone' : 'texto'
      }

      const textos = paraCadaTexto((texto, node) => {
        for (const { token, base } of classesDe(texto)) {
          const viva = VIVA.exec(base)
          if (viva) {
            const tipo = classificar(node, texto)
            const troca = token.replace(`text-${viva[1]}`, `text-${viva[1]}-texto`)
            if (tipo === 'texto' && !soDuvidas) {
              relatar(node, `Cor viva em texto: "${token}" não tem contraste de texto garantido. Use "${troca}". A cor "${viva[1]}" fica para fundo, borda e ícone decorativo.`)
            } else if (tipo === 'duvida' && soDuvidas) {
              relatar(node, `Confira "${token}": se colore texto, use "${troca}"; se colore só ícone decorativo, mantenha.`)
            }
          } else if (base === 'text-ambar-numero') {
            const dono = donoDoClassName(node)
            const classes = (dono ? classesDoElemento(context, dono) : classesDe(texto)).filter((c) => !c.variantes).map((c) => c.base)
            const grande = classes.some((c) => /^text-[2-9]xl$/.test(c)) || (classes.includes('text-xl') && classes.some((c) => c === 'font-bold' || c === 'tabular'))
            // Fora de um className (constante ou prop de peça), o tamanho é decidido em outro lugar.
            if (grande || soDuvidas === Boolean(dono)) continue
            relatar(node, dono
              ? `"${token}" só serve para texto grande (text-2xl, ou text-xl em negrito), na mesma lista de classes. Em letra menor use text-ambar-texto.`
              : `Confira "${token}": só vale se quem recebe a classe usar text-2xl (ou text-xl em negrito). Se não, use text-ambar-texto.`)
          }
        }
      })

      return {
        ImportDeclaration(node) {
          if (node.source.value === 'lucide-react') for (const s of node.specifiers) icones.add(s.local.name)
        },
        ...textos,
      }
    },
  }
}
