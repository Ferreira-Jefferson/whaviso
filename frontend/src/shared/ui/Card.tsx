import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

/**
 * @peca Card
 * @use Caixa branca que agrupa um bloco de conteúdo.
 * @nao Número de painel: StatCard. Não ponha Card dentro de Card.
 * @exemplo <Card>conteúdo</Card>
 */
export function Card({ className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-card border border-linha bg-cartao p-5',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
