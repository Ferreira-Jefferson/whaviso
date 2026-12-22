// Faixa de alertas no topo do console: uma linha com o total de problemas e um link por cartão
// do painel (`/plataforma/painel#alerta-<chave>`). Some quando não há alerta.
import { Link } from 'react-router'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/shared/ui'
import { useAlertasOperador } from '../alertas_operador'

export function AlertasConsole() {
  const alertas = useAlertasOperador()
  if (alertas.length === 0) return null
  const total = alertas.reduce((soma, a) => soma + a.quantidade, 0)
  return (
    <section
      aria-label="Alertas da plataforma"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linha bg-papel-2 px-4 py-2.5 text-sm md:px-6"
    >
      <p className="flex items-center gap-2 font-semibold text-tinta">
        <TriangleAlert className="size-4 flex-none" aria-hidden />
        {total} {total === 1 ? 'problema' : 'problemas'} na plataforma
      </p>
      <ul className="flex flex-wrap gap-2">
        {alertas.map((a) => (
          <li key={a.chave}>
            <Link
              to={`/plataforma/painel#alerta-${a.chave}`}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-pill border border-linha bg-cartao px-2.5 py-1 pointer-coarse:min-h-11 pointer-coarse:px-3.5 text-xs font-medium text-tinta hover:underline',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
              )}
            >
              {a.titulo}
              <span className="tabular font-bold">{a.quantidade}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
