import type { ReactNode } from 'react'
import { Card } from './Card'
import { ErrorState } from './ErrorState'
import { Skeleton } from './Skeleton'

interface BlocoPainelProps {
  titulo: string
  descricao?: string
  carregando?: boolean
  erro?: boolean
  aoTentarDeNovo?: () => void
  children?: ReactNode
}

/**
 * @peca BlocoPainel
 * @use Cartão de painel com título, carregamento e erro próprios, para um bloco falhar sem derrubar a tela.
 * @nao Sem estados de consulta, use Card com SectionHeader. Número único é StatCard.
 * @exemplo <BlocoPainel titulo="Vendas" carregando={q.isPending} erro={q.isError} aoTentarDeNovo={() => void q.refetch()}>...</BlocoPainel>
 */
export function BlocoPainel({ titulo, descricao, carregando, erro, aoTentarDeNovo, children }: BlocoPainelProps) {
  return (
    <Card>
      <h2 className="text-lg text-salvia">{titulo}</h2>
      {descricao && <p className="mt-0.5 text-xs text-tinta-2">{descricao}</p>}
      <div className="mt-4">
        {erro ? (
          <ErrorState aoTentarDeNovo={aoTentarDeNovo} />
        ) : carregando ? (
          <div aria-busy="true" className="grid gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  )
}
