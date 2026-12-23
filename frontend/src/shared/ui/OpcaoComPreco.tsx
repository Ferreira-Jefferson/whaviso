import type { InputHTMLAttributes } from 'react'
import { formatarCentavos } from '../format'
import { cn } from './cn'

export interface OpcaoComPrecoProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  /** `radio` quando o grupo aceita uma só; `checkbox` quando soma várias. */
  tipo: 'radio' | 'checkbox'
  nome: string
  /** Acréscimo em centavos. Zero não aparece. */
  precoCentavos: number
  /** Classes do <label> (a linha inteira). */
  className?: string
}

/**
 * @peca OpcaoComPreco
 * @use Opção de item (adicional, tamanho, sabor) com o acréscimo no preço, em radio ou checkbox.
 * @nao Sem preço: CaixaMarcar. Poucas escolhas lado a lado: SegmentedControl.
 * @exemplo <OpcaoComPreco tipo="radio" name="tamanho" nome="Grande" precoCentavos={500} checked={v} onChange={escolher} />
 */
export function OpcaoComPreco({ tipo, nome, precoCentavos, className, disabled, ...input }: OpcaoComPrecoProps) {
  return (
    <label
      className={cn(
        'flex min-h-9 items-center gap-2 text-sm text-tinta pointer-coarse:min-h-11',
        disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
        className,
      )}
    >
      <input {...input} type={tipo} disabled={disabled} className="size-4 flex-none accent-salvia" />
      <span className="min-w-0 flex-1 break-words">{nome}</span>
      {precoCentavos > 0 && <span className="tabular-nums text-tinta-2">+{formatarCentavos(precoCentavos)}</span>}
    </label>
  )
}
