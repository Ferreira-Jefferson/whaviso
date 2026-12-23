import type { ReactNode } from 'react'
import { cn } from './cn'

interface EmptyStateProps {
  titulo: string
  descricao?: string
  icone?: ReactNode
  acao?: ReactNode
  className?: string
  /** Dentro de um cartão ou de uma coluna estreita: sem ícone, com menos margem e letra menor. */
  compacto?: boolean
}

/**
 * @peca EmptyState
 * @use Lista ou área sem nada, com o próximo passo. Dentro de um cartão, use `compacto`.
 * @nao Falha ao carregar: ErrorState.
 * @exemplo <EmptyState titulo="Nenhum cliente" descricao="Os clientes aparecem no primeiro pedido." />
 */
export function EmptyState({ titulo, descricao, icone, acao, className, compacto = false }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-card border border-dashed border-linha bg-cartao text-center',
        compacto ? 'px-4 py-5' : 'px-6 py-12',
        className,
      )}
    >
      {icone && !compacto && <div className="mb-3 text-salvia">{icone}</div>}
      <h3 className={cn('text-tinta', compacto ? 'text-base' : 'text-lg')}>{titulo}</h3>
      {descricao && (
        <p className="mt-1 max-w-sm text-sm text-tinta-2">{descricao}</p>
      )}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  )
}
