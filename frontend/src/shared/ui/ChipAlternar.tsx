import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'

interface ChipAlternarProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'aria-pressed' | 'type' | 'children'> {
  marcado: boolean
  aoMudar: (marcado: boolean) => void
  children: ReactNode
  /** Nome completo quando o texto visível é abreviado. Ex.: "Segunda-feira" para "Seg". */
  rotulo?: string
  disabled?: boolean
  className?: string
}

/**
 * @peca ChipAlternar
 * @use Pílula que liga e desliga, em grupo de várias escolhas (dias da semana, opções). Ponha o grupo em Field com `grupo`.
 * @nao Uma só escolha entre poucas é SegmentedControl. Ligar uma configuração é Switch.
 * @exemplo <ChipAlternar marcado={ligado} aoMudar={mudar} rotulo="Segunda-feira">Seg</ChipAlternar>
 */
export function ChipAlternar({ marcado, aoMudar, children, rotulo, disabled, className, ...resto }: ChipAlternarProps) {
  return (
    <button
      {...resto}
      type="button"
      aria-pressed={marcado}
      aria-label={rotulo}
      disabled={disabled}
      onClick={() => aoMudar(!marcado)}
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border px-4 text-sm font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
        'disabled:cursor-not-allowed disabled:opacity-50',
        marcado ? 'border-salvia bg-salvia text-papel' : 'border-linha bg-cartao text-tinta hover:bg-papel-2',
        className,
      )}
    >
      {children}
    </button>
  )
}
