import { useLayoutEffect, useRef, useState } from 'react'
import { Button } from './Button'
import { cn } from './cn'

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
  // O botão some na última página: o foco vai para o aviso de fim, no mesmo lugar.
  const [usado, setUsado] = useState(false)
  const fim = useRef<HTMLParagraphElement>(null)
  const acabou = temMais === false && usado
  useLayoutEffect(() => {
    if (acabou && document.activeElement === document.body) fim.current?.focus()
  }, [acabou])

  if (!temMais) {
    if (!acabou) return null
    return (
      <div className={cn('flex justify-center', className)}>
        <p
          ref={fim}
          tabIndex={-1}
          onBlur={() => setUsado(false)}
          className="rounded-input px-2 py-1 text-miudo text-tinta-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia"
        >
          Não há mais para carregar.
        </p>
      </div>
    )
  }
  return (
    <div className={cn('flex justify-center', className)}>
      <Button
        type="button"
        variante={variante}
        tamanho={tamanho}
        loading={carregando}
        onBlur={() => setUsado(false)}
        onClick={() => {
          setUsado(true)
          aoCarregar()
        }}
      >
        {rotulo}
      </Button>
    </div>
  )
}
