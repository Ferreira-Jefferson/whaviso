import type { ReactNode } from 'react'
import { cn } from './cn'

interface SecaoJanelaProps {
  titulo: string
  children: ReactNode
  className?: string
}

/**
 * @peca SecaoJanela
 * @use Bloco com título miúdo dentro de uma janela de detalhe.
 * @nao Seção de página é SectionHeader. Bloco de painel com carregamento é BlocoPainel.
 * @exemplo <SecaoJanela titulo="Pagamento"><p>Pix</p></SecaoJanela>
 */
export function SecaoJanela({ titulo, children, className }: SecaoJanelaProps) {
  return (
    <section className={cn('mt-5 first:mt-0', className)}>
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-tinta-2">{titulo}</h3>
      {children}
    </section>
  )
}
