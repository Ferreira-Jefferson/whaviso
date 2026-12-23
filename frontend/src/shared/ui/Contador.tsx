// Contador do cabeçalho de uma tela ("12 abertas"): número grande e rótulo miúdo, dentro de um <dl>.
// Para cartão de métrica use o StatCard.
import { cn } from './cn'

interface ContadorProps {
  valor: number
  rotulo: string
  /** Cor do número (ex.: `text-folha-texto`). Sem efeito quando `alerta` está ligado. */
  cor?: string
  /** Faixa estreita que divide a linha no celular (ex.: quadro de pedidos): centrado, com folga própria. */
  denso?: boolean
  /** Pinta o número de barro e o fundo de barro claro (ex.: atrasados acima de zero). */
  alerta?: boolean
  className?: string
}

export function Contador({ valor, rotulo, cor, denso = false, alerta = false, className }: ContadorProps) {
  return (
    <div
      className={cn(
        denso
          ? 'flex min-w-0 flex-auto flex-col items-center gap-0.5 px-1.5 py-2 sm:px-4 md:flex-none md:items-end md:px-5'
          : 'grid md:text-right',
        alerta && 'bg-barro/5',
        className,
      )}
    >
      <dd
        className={cn(
          'order-1 font-display text-2xl font-semibold tabular-nums',
          denso ? 'leading-none' : 'leading-tight',
          alerta ? 'text-barro-texto' : (cor ?? (denso && 'text-tinta')),
        )}
      >
        {valor}
      </dd>
      <dt
        className={cn(
          'order-2 font-bold uppercase text-tinta-2',
          denso ? 'text-mini sm:tracking-[0.06em]' : 'text-xs tracking-[0.04em]',
        )}
      >
        {rotulo}
      </dt>
    </div>
  )
}
