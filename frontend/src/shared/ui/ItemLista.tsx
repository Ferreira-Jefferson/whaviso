import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'

interface ItemListaProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selecionado: boolean
  children: ReactNode
}

/**
 * @peca ItemLista
 * @use Linha de uma lista que abre o detalhe ao lado (conversas, chamados). Encosta nas bordas do painel.
 * @nao Item solto com borda própria é CartaoClicavel. Dados em colunas são TableResponsive.
 * @exemplo <ItemLista selecionado={id === aberto} onClick={() => abrir(id)}>...</ItemLista>
 */
export function ItemLista({ selecionado, children, className, ...rest }: ItemListaProps) {
  return (
    <button
      type="button"
      aria-current={selecionado ? 'true' : undefined}
      className={cn(
        'flex w-full items-start gap-3 border-b border-linha px-4 py-3 text-left transition-colors',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-salvia',
        selecionado ? 'bg-salvia-claro shadow-marcador' : 'hover:bg-papel-2',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
