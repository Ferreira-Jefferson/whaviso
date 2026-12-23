import type { ReactNode } from 'react'
import { cn } from './cn'

interface DadoProps {
  rotulo: ReactNode
  children: ReactNode
  /** `linha`: rótulo à esquerda e valor à direita. `coluna`: valor embaixo do rótulo, para grades. */
  arranjo?: 'linha' | 'coluna'
  className?: string
  classNameValor?: string
}

/**
 * @peca Dado
 * @use Par rótulo e valor dentro de um <dl>: ficha, resumo, credencial.
 * @nao Número de destaque é StatCard ou Contador. Várias linhas com as mesmas colunas são TableResponsive.
 * @exemplo <dl className="grid gap-2 text-sm"><Dado rotulo="Total">R$ 10,00</Dado></dl>
 */
export function Dado({ rotulo, children, arranjo = 'linha', className, classNameValor }: DadoProps) {
  const linha = arranjo === 'linha'
  return (
    <div className={cn(linha ? 'flex items-baseline justify-between gap-3' : 'flex min-w-0 flex-col', className)}>
      <dt className={cn('text-tinta-2', linha && 'max-w-[60%] flex-none')}>{rotulo}</dt>
      <dd className={cn('min-w-0 break-words font-medium text-tinta', linha && 'text-right', classNameValor)}>{children}</dd>
    </div>
  )
}
