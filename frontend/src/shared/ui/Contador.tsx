import type { ReactNode } from 'react'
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
  /** Ícone antes do rótulo. Muda o arranjo para rótulo em cima e número embaixo, em faixa de partes iguais. */
  icone?: ReactNode
  className?: string
}

/**
 * @peca Contador
 * @use Número do cabeçalho de uma tela ("12 abertas"), com rótulo miúdo, dentro de um <dl>.
 * @nao Cartão de métrica é StatCard. Par rótulo e valor de uma ficha é Dado.
 * @exemplo <dl className="flex"><Contador valor={12} rotulo="Abertos" denso /></dl>
 */
export function Contador({ valor, rotulo, cor, denso = false, alerta = false, icone, className }: ContadorProps) {
  if (icone) {
    return (
      <div className={cn('flex min-w-0 flex-1 flex-col gap-1.5 px-2 py-3 sm:px-5', alerta && 'bg-barro/5', className)}>
        <dt className="flex items-center gap-1 text-mini font-bold uppercase tracking-[0.02em] text-tinta-2 sm:gap-1.5 sm:tracking-[0.06em]">
          {/* Em tela muito estreita o ícone sai para o rótulo caber. */}
          <span className="hidden text-salvia min-[400px]:inline">{icone}</span>
          {rotulo}
        </dt>
        <dd className={cn('font-display text-2xl font-semibold leading-none tabular-nums', alerta ? 'text-barro-texto' : (cor ?? 'text-tinta'))}>
          {valor}
        </dd>
      </div>
    )
  }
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
