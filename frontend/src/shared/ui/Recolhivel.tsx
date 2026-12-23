import type { DetailsHTMLAttributes, ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from './cn'

interface RecolhivelProps extends Omit<DetailsHTMLAttributes<HTMLDetailsElement>, 'title'> {
  /** Texto do cabeçalho. Só conteúdo de linha, sem título (h2, h3) nem botão. */
  titulo: ReactNode
  tom?: 'marca' | 'neutro'
  children: ReactNode
  classNameTitulo?: string
}

/**
 * @peca Recolhivel
 * @use Conteúdo secundário que abre e fecha: lançamentos, itens cancelados, mais opções.
 * @nao Para alternar entre áreas de mesmo peso, use Tabs.
 * @exemplo <Recolhivel titulo="Cancelados (2)"><ul>...</ul></Recolhivel>
 */
export function Recolhivel({ titulo, tom = 'neutro', children, className, classNameTitulo, ...rest }: RecolhivelProps) {
  return (
    <details className={cn('group text-sm', className)} {...rest}>
      <summary
        className={cn(
          'flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
          tom === 'marca' ? 'text-salvia' : 'text-tinta-2',
          classNameTitulo,
        )}
      >
        <ChevronDown className="size-4 flex-none transition-transform group-open:rotate-180" aria-hidden />
        <span className="min-w-0 flex-1 break-words">{titulo}</span>
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  )
}
