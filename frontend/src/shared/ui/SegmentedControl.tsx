// SegmentedControl: seletor de opção única em "pílulas" (segmentos).
// Reusado para a direção no formulário e para as abas de status na lista.
// Genérico no tipo do valor (string). Acessível via role=radiogroup.
import { useContext } from 'react'
import { cn } from './cn'
import { CampoCtx } from './campo_ctx'

export interface SegmentOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: ReadonlyArray<SegmentOption<T>>
  /** Rótulo acessível do grupo. Dentro de um Field com `grupo`, vale o rótulo visível. */
  ariaLabel: string
  /**
   * Mantém os segmentos numa única linha (sem quebrar). Use dentro de um
   * container com `overflow-x-auto` em espaços estreitos: em vez de empilhar,
   * os segmentos rolam na horizontal.
   */
  semQuebra?: boolean
  /**
   * Ocupa a largura toda, dividindo os segmentos por igual (estilo iOS). Bom em
   * colunas estreitas: todos aparecem, sem quebra nem corte. Padding menor.
   */
  preencher?: boolean
  className?: string
}

/**
 * @peca SegmentedControl
 * @use Uma escolha entre 2 a 5 opções curtas.
 * @nao Muitas opções: Select. Trocar de painel de conteúdo: Tabs.
 * @exemplo <SegmentedControl ariaLabel="Situação" value={v} onChange={setV} options={opcoes} />
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  semQuebra = false,
  preencher = false,
  className,
}: SegmentedControlProps<T>) {
  const campo = useContext(CampoCtx)
  const rotuloVisivel = campo?.grupo ? campo.rotuloId : undefined
  return (
    <div
      role="radiogroup"
      aria-label={rotuloVisivel ? undefined : ariaLabel}
      aria-labelledby={rotuloVisivel}
      className={cn(
        // w-fit: num container flex-col (align-items: stretch) o inline-flex
        // esticaria; fit-content trava na largura do conteúdo. Por padrão quebra
        // linha quando não cabe; `semQuebra` fica numa linha só (o container de
        // fora rola na horizontal); `preencher` estica e divide por igual.
        // Raio de meia altura: pílula em uma linha, cantos redondos (não um oval) quando quebra.
        'gap-1 rounded-[1.625rem] border border-linha bg-papel-2 p-1',
        preencher ? 'flex w-full' : 'inline-flex w-fit',
        preencher || semQuebra ? 'flex-nowrap' : 'flex-wrap',
        className,
      )}
    >
      {options.map((op) => {
        const ativo = op.value === value
        return (
          <button
            key={op.value}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => onChange(op.value)}
            className={cn(
              'whitespace-nowrap rounded-pill py-1.5 text-center transition-colors pointer-coarse:min-h-11 pointer-coarse:min-w-11',
              // min-w-fit: a divisão é por igual, mas nenhum segmento fica menor que o próprio texto.
              preencher ? 'min-w-fit flex-1 px-2 text-miudo pointer-coarse:min-w-fit' : 'px-4 text-sm pointer-coarse:px-3',
              !preencher && semQuebra && 'flex-none',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
              ativo
                ? 'bg-salvia text-papel'
                : 'text-tinta-2 hover:text-tinta',
            )}
          >
            {op.label}
          </button>
        )
      })}
    </div>
  )
}
