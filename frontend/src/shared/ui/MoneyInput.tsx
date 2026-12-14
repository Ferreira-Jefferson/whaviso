// MoneyInput: campo de dinheiro BRL que emite CENTAVOS (int). Um dos dois únicos
// pontos de conversão de dinheiro (o outro é MoneyText). Proibido parseFloat
// de valor solto em qualquer outro lugar (plano risco nº 5).
//
// Digitação em reais, como a pessoa escreve: "100" vale R$ 100,00; "12,50" vale R$ 12,50;
// "0,5" vale R$ 0,50. Vírgula (ou ponto com 1 a 2 casas no fim) separa os centavos. Antes era
// "caixa eletrônico" (cada dígito virava centavo) e "100" virava R$ 1,00. Ao sair do campo, o
// valor aparece formatado (R$ 100,00). O valor controlado é o número de centavos (ou null).
import { forwardRef, useCallback, useEffect, useState, type InputHTMLAttributes } from 'react'
import { brl } from '../format'
import { cn } from './cn'
import { centavosDeTexto } from './centavosDeTexto'

/** Centavos como texto editável em reais: 10000 -> "100"; 1250 -> "12,50". */
function textoDeCentavos(centavos: number): string {
  if (centavos % 100 === 0) return String(centavos / 100)
  return (centavos / 100).toFixed(2).replace('.', ',')
}

type MoneyInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type' | 'inputMode'
> & {
  /** Valor em centavos (int) ou null quando vazio. */
  value: number | null
  /** Emite o novo valor em centavos (int) ou null. */
  onChange: (centavos: number | null) => void
  invalido?: boolean
}

export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(
  ({ value, onChange, className, invalido, onFocus, onBlur, ...rest }, ref) => {
    // Texto em edição (só enquanto o campo tem foco); fora disso mostra o valor formatado.
    const [editando, setEditando] = useState<string | null>(null)

    // O pai trocou o valor (ex.: dialog zerou o campo): descarta o texto em edição que não bate mais.
    useEffect(() => {
      setEditando((atual) => (atual !== null && centavosDeTexto(atual) !== value ? null : atual))
    }, [value])

    const texto = editando ?? (value === null ? '' : brl(value))

    const handleChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        const limpo = e.target.value.replace(/[^\d.,]/g, '')
        setEditando(limpo)
        onChange(centavosDeTexto(limpo))
      },
      [onChange],
    )

    return (
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        value={texto}
        onChange={handleChange}
        onFocus={(e) => {
          setEditando(value === null ? '' : textoDeCentavos(value))
          onFocus?.(e)
        }}
        onBlur={(e) => {
          setEditando(null)
          onBlur?.(e)
        }}
        aria-invalid={invalido || undefined}
        placeholder="R$ 0,00"
        className={cn(
          'w-full rounded-input border bg-cartao px-3 py-2.5 text-sm text-tinta tabular',
          'placeholder:font-normal placeholder:text-tinta-2/60',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-salvia',
          'disabled:cursor-not-allowed disabled:opacity-60',
          invalido ? 'border-barro' : 'border-linha',
          className,
        )}
        {...rest}
      />
    )
  },
)
MoneyInput.displayName = 'MoneyInput'
