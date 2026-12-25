import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from './cn'

type Tom = 'marca' | 'perigo' | 'atual'

const TONS: Record<Tom, string> = {
  marca: 'text-salvia',
  perigo: 'text-barro-texto',
  atual: 'text-inherit',
}

interface Comum {
  children: ReactNode
  /** `atual` herda a cor do texto em volta (dentro de um Banner). */
  tom?: Tom
  className?: string
}

type LinkTextoProps = Comum &
  (
    | { para: string; href?: never; onClick?: () => void; disabled?: never }
    | { href: string; para?: never; onClick?: () => void; disabled?: never; target?: string; rel?: string; /** Baixa o arquivo com este nome. */ baixar?: string }
    | { onClick: () => void; para?: never; href?: never; disabled?: boolean }
  )

/**
 * @peca LinkTexto
 * @use Ação ou navegação escrita como texto sublinhado: "Remover", "Revelar", "Abrir o caixa".
 * @nao Se deve parecer botão, use Button (ação) ou LinkBotao (navegação).
 * @exemplo <LinkTexto para="/pessoas">Pessoas</LinkTexto>
 */
export function LinkTexto(props: LinkTextoProps) {
  const { children, tom = 'marca', className } = props
  const classes = cn(
    // Só o link com ícone é caixa flex. O de texto quebra junto com a frase: o "(" não fica sozinho no fim da linha.
    'inline items-center gap-1 has-[>svg]:inline-flex rounded-sm font-medium underline underline-offset-2 hover:opacity-80',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
    // No toque, a área de acerto tem 44px sem mudar a altura da linha do texto.
    'relative pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:top-1/2 pointer-coarse:after:h-11 pointer-coarse:after:-translate-y-1/2',
    'disabled:cursor-not-allowed disabled:opacity-50',
    TONS[tom],
    className,
  )

  if (props.para !== undefined) {
    return (
      <Link to={props.para} onClick={props.onClick} className={classes}>
        {children}
      </Link>
    )
  }
  if (props.href !== undefined) {
    const externo = props.target === '_blank'
    return (
      <a href={props.href} target={props.target} download={props.baixar} rel={props.rel ?? (externo ? 'noopener noreferrer' : undefined)} onClick={props.onClick} className={classes}>
        {children}
      </a>
    )
  }
  return (
    <button type="button" onClick={props.onClick} disabled={props.disabled} className={classes}>
      {children}
    </button>
  )
}
