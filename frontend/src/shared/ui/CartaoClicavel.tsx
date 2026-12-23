import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'

interface CartaoClicavelProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Cartão da opção aberta ou escolhida. */
  selecionado?: boolean
  /** Linha baixa, para listas dentro de janelas e colunas. */
  denso?: boolean
  children: ReactNode
}

/**
 * @peca CartaoClicavel
 * @use Cartão inteiro que é um botão: escolher loja, conta, cliente, fluxo ou importação.
 * @nao Cartão com botões dentro é Card. Linha de painel mestre e detalhe é ItemLista.
 * @exemplo <CartaoClicavel onClick={escolher}><span className="min-w-0 flex-1 truncate">Loja Centro</span></CartaoClicavel>
 */
export function CartaoClicavel({ selecionado, denso = false, children, className, ...rest }: CartaoClicavelProps) {
  return (
    <button
      type="button"
      aria-current={selecionado || undefined}
      className={cn(
        'flex min-h-11 w-full items-center gap-3 border text-left transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
        'disabled:cursor-not-allowed disabled:opacity-60',
        denso ? 'rounded-input px-3 py-2 text-sm' : 'rounded-card p-3',
        selecionado ? 'border-salvia bg-salvia-claro/50' : 'border-linha bg-cartao hover:border-salvia/40 hover:bg-papel-2',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
