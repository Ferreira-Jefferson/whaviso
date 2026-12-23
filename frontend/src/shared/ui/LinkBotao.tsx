import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { classesBotao, type TamanhoBotao, type VarianteBotao } from './botao_estilo'

type LinkBotaoProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  children: ReactNode
  variante?: VarianteBotao
  tamanho?: TamanhoBotao
} & ({ para: string; href?: never } | { href: string; para?: never })

/**
 * @peca LinkBotao
 * @use Navegação com cara de botão: rota do app (`para`) ou endereço externo (`href`).
 * @nao Se o clique executa algo na tela, use Button. Nunca ponha Button dentro de Link.
 * @exemplo <LinkBotao para="/entrar">Entrar</LinkBotao>
 */
export function LinkBotao({ para, href, children, variante = 'primary', tamanho = 'md', className, target, rel, ...rest }: LinkBotaoProps) {
  const classes = classesBotao(variante, tamanho, className)
  const relFinal = rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)
  if (para !== undefined) {
    return (
      <Link to={para} target={target} rel={relFinal} className={classes} {...rest}>
        {children}
      </Link>
    )
  }
  return (
    <a href={href} target={target} rel={relFinal} className={classes} {...rest}>
      {children}
    </a>
  )
}
