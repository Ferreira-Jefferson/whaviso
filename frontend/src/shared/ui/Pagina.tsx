// Moldura de página do app: título, descrição, ações, linha divisória e o conteúdo.
// Fora dela só ficam as telas de desenho próprio (quadro de pedidos, cozinha, conversas, landing e
// páginas públicas).
import type { ReactNode } from 'react'
import { cn } from './cn'

interface PaginaProps {
  titulo: string
  /** Texto sob o título. Vai dentro de um <p>: só conteúdo de linha. */
  descricao?: ReactNode
  /** Botões, filtros ou contadores à direita do título; descem para baixo dele em tela estreita. */
  acoes?: ReactNode
  /** Linha acima do título (ex.: o botão de voltar). */
  antes?: ReactNode
  /** Classes do contêiner da página (ex.: `animate-rise`, `flex flex-col gap-5`). */
  className?: string
  /** Classes do cabeçalho (ex.: `mb-0` quando o conteúdo já traz a própria margem). */
  classNameCabecalho?: string
  /** Classes do bloco de ações (ex.: `max-md:w-full`). */
  classNameAcoes?: string
  children?: ReactNode
}

/**
 * @peca Pagina
 * @use Moldura de toda tela do app: título, descrição, ações e conteúdo.
 * @nao Quadro de pedidos, cozinha, conversas, landing e páginas públicas têm desenho próprio.
 * @exemplo <Pagina titulo="Clientes" descricao="Quem já pediu.">conteúdo</Pagina>
 */
export function Pagina({
  titulo,
  descricao,
  acoes,
  antes,
  className,
  classNameCabecalho,
  classNameAcoes,
  children,
}: PaginaProps) {
  return (
    <div className={className}>
      {antes}
      <header className={cn('mb-6', classNameCabecalho)}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl text-salvia sm:text-3xl">{titulo}</h1>
            {descricao && <p className="mt-1 text-sm text-tinta-2">{descricao}</p>}
          </div>
          {acoes && <div className={cn('flex items-center gap-2', classNameAcoes)}>{acoes}</div>}
        </div>
        {/* divisor decorativo fino, estilo editorial */}
        <div className="mt-4 h-px w-full bg-linha" />
      </header>
      {children}
    </div>
  )
}
