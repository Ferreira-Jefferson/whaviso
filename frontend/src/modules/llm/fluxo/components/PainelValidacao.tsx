// Resultado da validacao do rascunho: erros bloqueiam a publicacao; avisos nao.
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Banner, LinkTexto } from '@/shared/ui'
import type { FluxoProblema, FluxoValidacao } from '@/shared/contracts/_generated/fluxo'
import { ROTULO_PROBLEMA } from '../estados'

function irParaNode(id: string, aoSelecionar?: (id: string) => void) {
  aoSelecionar?.(id)
  document.getElementById(`node-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function Lista({
  itens,
  tom,
  aoSelecionar,
}: {
  itens: FluxoProblema[]
  tom: 'erro' | 'info'
  aoSelecionar?: (id: string) => void
}) {
  return (
    <ul className="flex flex-col gap-2">
      {itens.map((p, i) => (
        <li key={i}>
          <Banner tom={tom}>
            <span className="font-medium">{ROTULO_PROBLEMA[p.codigo]}.</span> {p.mensagem}
            {p.node_id && (
              <LinkTexto tom="atual" onClick={() => irParaNode(p.node_id as string, aoSelecionar)} className="ml-2">
                Ver etapa
              </LinkTexto>
            )}
          </Banner>
        </li>
      ))}
    </ul>
  )
}

export function PainelValidacao({
  resultado,
  aoSelecionar,
}: {
  resultado: FluxoValidacao
  /** Opcional: no canvas, também seleciona a etapa do problema (na lista o scroll já a revela). */
  aoSelecionar?: (id: string) => void
}) {
  return (
    <section aria-label="Resultado da validação" className="flex flex-col gap-3">
      {resultado.valido ? (
        <Banner tom="sucesso" className="flex items-center gap-2">
          <CheckCircle2 className="size-5 flex-none" aria-hidden />
          Fluxo válido. Pode publicar.
        </Banner>
      ) : (
        <Banner tom="erro" className="flex items-center gap-2 text-base">
          <AlertTriangle className="size-5 flex-none" aria-hidden />
          <h3 className="font-display text-base font-semibold">
            {resultado.erros.length === 1
              ? '1 problema impede a publicação'
              : `${resultado.erros.length} problemas impedem a publicação`}
          </h3>
        </Banner>
      )}
      {resultado.erros.length > 0 && <Lista itens={resultado.erros} tom="erro" aoSelecionar={aoSelecionar} />}
      {resultado.avisos.length > 0 && (
        <>
          <h3 className="text-sm font-medium text-tinta">Avisos</h3>
          <Lista itens={resultado.avisos} tom="info" aoSelecionar={aoSelecionar} />
        </>
      )}
    </section>
  )
}
