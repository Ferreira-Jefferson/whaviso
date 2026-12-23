import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  /** Elemento HTML, quando o bloco é uma seção ou um item com sentido próprio. */
  como?: 'div' | 'section' | 'article'
}

/**
 * @peca Card
 * @use Caixa branca que agrupa um bloco de conteúdo.
 * @nao Número de painel: StatCard. Não ponha Card dentro de Card.
 * @exemplo <Card>conteúdo</Card>
 */
export function Card({ como: Tag = 'div', className, children, ...rest }: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-card border border-linha bg-cartao p-5',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
