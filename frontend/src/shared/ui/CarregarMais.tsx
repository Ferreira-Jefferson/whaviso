import { Button } from './Button'
import { cn } from './cn'
import { Spinner } from './Spinner'

interface CarregarMaisProps {
  /** Há próxima página? Sem ela, nada aparece. */
  temMais: boolean | undefined
  carregando: boolean
  aoCarregar: () => void
  rotulo?: string
  variante?: 'secondary' | 'ghost'
  tamanho?: 'md' | 'sm'
  className?: string
}

/**
 * @peca CarregarMais
 * @use Botão no fim (ou no topo) de uma lista paginada por cursor.
 * @nao Não serve para trocar de período: use SeletorPeriodo.
 * @exemplo <CarregarMais temMais={lista.hasNextPage} carregando={lista.isFetchingNextPage} aoCarregar={() => void lista.fetchNextPage()} />
 */
export function CarregarMais({
  temMais,
  carregando,
  aoCarregar,
  rotulo = 'Carregar mais',
  variante = 'secondary',
  tamanho = 'md',
  className,
}: CarregarMaisProps) {
  if (!temMais) return null
  return (
    <div className={cn('flex justify-center', className)}>
      {/* aria-disabled, não disabled: o botão mantém o foco do teclado enquanto a página chega. */}
      <Button
        type="button"
        variante={variante}
        tamanho={tamanho}
        aria-disabled={carregando || undefined}
        aria-busy={carregando}
        onClick={() => {
          if (!carregando) aoCarregar()
        }}
        className="aria-disabled:cursor-progress aria-disabled:opacity-70"
      >
        {carregando && <Spinner />}
        {rotulo}
      </Button>
    </div>
  )
}
