// Faixa de alertas no topo do console: uma linha com o total de problemas e um link por cartão
// do painel (`/plataforma/painel#alerta-<chave>`). Some quando não há alerta.
import { TriangleAlert } from 'lucide-react'
import { LinkBotao } from '@/shared/ui'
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
            <LinkBotao
              para={`/plataforma/painel#alerta-${a.chave}`}
              variante="secondary"
              tamanho="sm"
              className="min-h-8 gap-1.5 px-2.5 py-1 text-xs font-medium hover:underline pointer-coarse:min-h-11 pointer-coarse:px-3.5"
            >
              {a.titulo}
              <span className="tabular font-bold">{a.quantidade}</span>
            </LinkBotao>
          </li>
        ))}
      </ul>
    </section>
  )
}
