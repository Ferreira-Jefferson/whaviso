// Classes que redesenham Card, Badge ou Button num elemento comum.
import { classesDoElemento, nomeJsx, relator } from './comum.mjs'

const CAIXAS = /^(div|section|article|li|form|aside|ul|ol|a|Link|NavLink)$/
const SELOS = /^(span|p|div|li|strong|small)$/
const LINKS = /^(a|Link|NavLink|label)$/

export default {
  meta: { type: 'problem', docs: { description: 'Elemento com classes que imitam uma peça.' } },
  create(context) {
    const relatar = relator(context)
    return {
      JSXOpeningElement(node) {
        const nome = nomeJsx(node.name)
        if (!CAIXAS.test(nome) && !SELOS.test(nome) && !LINKS.test(nome)) return
        const classes = classesDoElemento(context, node)
        const fixas = classes.filter((c) => !c.variantes).map((c) => c.base)
        const tem = (re) => fixas.some((c) => re.test(c))

        if (CAIXAS.test(nome) && tem(/^rounded-(card|xl|2xl|\[1[1-4]px\])$/) && tem(/^border(-linha(\/\d+)?)?$/) && !tem(/^border-dashed$/)) {
          relatar(node, `<${nome}> imita Card (rounded-card + border). Use Card e passe só o que muda em className (BlocoPainel se tiver carregamento próprio, CartaoClicavel se o cartão inteiro for botão). Se precisar de outra tag, acrescente a prop à peça Card.`)
        } else if (
          SELOS.test(nome) &&
          tem(/^rounded-(pill|full)$/) && tem(/^text-(mini|xs|miudo)$/) && tem(/^font-(medium|semibold|bold)$/) && tem(/^px-/) && tem(/^bg-/)
        ) {
          relatar(node, `<${nome}> imita Badge (pílula com letra pequena). Use Badge com tom neutro, marca, sucesso, atencao, erro ou revisao.`)
        } else if (
          LINKS.test(nome) &&
          tem(/^rounded-(pill|input|lg|md|full|\[\d+px\])$/) && tem(/^(px-|min-h-|h-)/) &&
          (tem(/^bg-(salvia|barro|tinta)$/) || (tem(/^rounded-(pill|full)$/) && tem(/^border$/) && tem(/^bg-cartao$/)))
        ) {
          relatar(node, `<${nome}> imita Button. Para navegar use LinkBotao; para executar uma ação use Button.`)
        }
      },
    }
  },
}
