// SectionHeader: cabecalho de secao dentro de uma pagina (titulo em font-display +
// contagem/meta opcional + acao opcional a direita). Consolida o padrao repetido em
// varios modulos (canais, fluxo, despacho, relatorios, plataforma_*).
import type { ReactNode } from 'react'
import { cn } from './cn'

interface SectionHeaderProps {
  titulo: string
  /** Id do h2, para a `section` apontar com aria-labelledby. */
  id?: string
  /** Ícone decorativo antes do título. */
  icone?: ReactNode
  /** Texto curto a direita do titulo (ex.: "12 itens"). */
  meta?: ReactNode
  /** Acao a direita (ex.: um Button). */
  acao?: ReactNode
  className?: string
}

/**
 * @peca SectionHeader
 * @use Título de um bloco dentro da página, com ícone, contagem e ação opcionais.
 * @nao Título da página: Pagina.
 * @exemplo <SectionHeader titulo="Itens" meta="12 itens" />
 */
export function SectionHeader({ titulo, id, icone, meta, acao, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-2', className)}>
      <h2 id={id} className="flex items-baseline gap-2 font-display text-lg font-semibold text-salvia">
        {icone != null && (
          <span className="self-center text-tinta-2" aria-hidden>
            {icone}
          </span>
        )}
        {titulo}
        {meta != null && <span className="text-sm font-normal text-tinta-2">{meta}</span>}
      </h2>
      {acao}
    </div>
  )
}
