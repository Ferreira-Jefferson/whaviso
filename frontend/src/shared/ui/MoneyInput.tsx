// MoneyInput: campo de dinheiro BRL que emite CENTAVOS (int). Um dos dois únicos
// pontos de conversão de dinheiro (o outro é MoneyText). Proibido parseFloat
// de valor solto em qualquer outro lugar (plano risco nº 5).
//
// Digitação em reais, como a pessoa escreve: "100" vale R$ 100,00; "12,50" vale R$ 12,50;
// "0,5" vale R$ 0,50. Vírgula (ou ponto com 1 a 2 casas no fim) separa os centavos. Antes era
// "caixa eletrônico" (cada dígito virava centavo) e "100" virava R$ 1,00. Ao sair do campo, o
// valor aparece formatado (R$ 100,00). O valor controlado é o número de centavos (ou null).
//
// Proteção contra erro de digitação (rodada 4): ao focar, o texto inteiro fica selecionado (digitar
// substitui, não emenda em "R$ 15,00" e vira 1.514,00). E, quando o valor digitado fica 10 vezes
// maior que o anterior (com diferença de R$ 50 ou mais) ou (só com `avisarValorAlto`, nos preços de item e opção) passa de R$ 1.000 num campo que
// estava vazio, uma linha de aviso mostra o valor em reais. A regra de conversão não muda.
import { forwardRef, useCallback, useEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { brl } from '../format'
import { cn } from './cn'
import { avisoDeValor, centavosDeTexto } from './centavosDeTexto'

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
  /** Avisa quando o campo vazio recebe mais de R$ 1.000. Só para preço de item e opção (aluguel e saldo são altos de verdade). */
  avisarValorAlto?: boolean
  /** Valor gravado no banco. Quando existe, é sempre o "era" do aviso, mesmo depois de sair e voltar ao campo (patricia-r12-001). */
  valorSalvo?: number | null
}

/**
 * @peca MoneyInput
 * @use Digitar dinheiro. Entrega centavos.
 * @nao Mostrar dinheiro: MoneyText. Número que não é dinheiro: Input.
 * @exemplo <MoneyInput value={centavos} onChange={setCentavos} />
 */
export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(
  ({ value, onChange, className, invalido, avisarValorAlto = false, valorSalvo, onFocus, onBlur, ...rest }, ref) => {
    // Texto em edição (só enquanto o campo tem foco); fora disso mostra o valor formatado.
    const [editando, setEditando] = useState<string | null>(null)
    // Valor de quando o campo ganhou foco: base do aviso de salto.
    const anterior = useRef<number | null>(null)
    const [aviso, setAviso] = useState<string | null>(null)
    // Último valor que o próprio campo emitiu: se o pai troca o valor por outro (outro item no mesmo
    // formulário), o aviso do valor anterior não vale mais (cida-r7v-01).
    const emitido = useRef<number | null>(value)

    // O pai trocou o valor (ex.: dialog zerou o campo): descarta o texto em edição que não bate mais.
    // Campo vazio e R$ 0,00 são o mesmo valor: o pai que guarda `c ?? 0` não pode reescrever o campo
    // no meio da digitação (patricia-r6-p3-02: apagar tudo deixava "0,00" e o que se digitava grudava).
    useEffect(() => {
      if (value !== emitido.current) {
        emitido.current = value
        setAviso(null)
      }
      setEditando((atual) => (atual !== null && (centavosDeTexto(atual) ?? 0) !== (value ?? 0) ? null : atual))
    }, [value])

    const texto = editando ?? (value === null ? '' : brl(value))

    const handleChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        const limpo = e.target.value.replace(/[^\d.,]/g, '')
        setEditando(limpo)
        const novo = centavosDeTexto(limpo)
        emitido.current = novo
        setAviso(avisoDeValor(anterior.current, novo, avisarValorAlto))
        onChange(novo)
      },
      [onChange, avisarValorAlto],
    )

    return (
      <>
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        value={texto}
        onChange={handleChange}
        onFocus={(e) => {
          const campo = e.currentTarget
          anterior.current = valorSalvo !== undefined ? valorSalvo : value
          setAviso(null)
          setEditando(value === null ? '' : textoDeCentavos(value))
          // Seleciona tudo depois da troca de texto: digitar substitui o valor em vez de emendar.
          setTimeout(() => campo.select(), 0)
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
          'placeholder:font-normal placeholder:text-tinta-2/90',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-salvia',
          'disabled:cursor-not-allowed disabled:opacity-60',
          invalido ? 'border-barro' : 'border-linha-campo',
          className,
        )}
        {...rest}
      />
      {/* A linha de baixo tem altura fixa: o eco some ao sair do campo, e se ela sumisse junto o botão
          embaixo subiria entre o mousedown e o mouseup e o primeiro clique se perderia
          (marcos-r9-001, cida-r9-002). */}
      <div data-testid="money-rodape" className="mt-1 min-h-4 text-xs">
        {aviso ? (
          <p role="status" className="font-medium text-ambar-texto">
            {aviso}
          </p>
        ) : (
          // Eco do valor enquanto digita: quem digita "1800" vê "Vale R$ 1.800,00" na hora, antes de salvar
          // (cida-r3-p3-preco1800). Um comportamento só: o número digitado é em reais.
          editando !== null &&
          value !== null &&
          centavosDeTexto(editando) !== null && (
            <p aria-live="polite" className="text-tinta-2">
              Vale {brl(value)}
            </p>
          )
        )}
      </div>
      </>
    )
  },
)
MoneyInput.displayName = 'MoneyInput'
