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
  /** Chip baixo e de canto reto, para lista com muitas opções. No toque continua com 44px. */
  fino?: boolean
  /** Marcado além do combinado (ex.: a terceira guarnição): fica âmbar, sem bloquear. */
  alerta?: boolean
  className?: string
}

/**
 * @peca ChipAlternar
 * @use Pílula que liga e desliga, em grupo de várias escolhas (dias da semana, opções). Ponha o grupo em Field com `grupo`.
 * @nao Uma só escolha entre poucas é SegmentedControl. Ligar uma configuração é Switch.
 * @exemplo <ChipAlternar marcado={ligado} aoMudar={mudar} rotulo="Segunda-feira">Seg</ChipAlternar>
 */
export function ChipAlternar({ marcado, aoMudar, children, rotulo, disabled, fino = false, alerta = false, className, ...resto }: ChipAlternarProps) {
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
        fino && 'min-h-9 min-w-9 gap-1.5 rounded-input px-2.5 py-1 font-bold pointer-coarse:min-h-11',
        marcado ? 'border-salvia bg-salvia text-papel' : 'border-linha bg-cartao text-tinta hover:bg-papel-2',
        !marcado && fino && 'border-linha-campo',
        marcado && alerta && 'border-ambar bg-ambar-claro text-ambar-texto',
        className,
      )}
    >
      {children}
    </button>
  )
}
