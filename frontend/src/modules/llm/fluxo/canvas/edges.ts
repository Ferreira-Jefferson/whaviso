import type { Edge } from '@xyflow/react'
import type { FluxoGrafo } from '@/shared/contracts/_generated/fluxo'
import { ROTULO_HANDLE, rotulosEtapas } from '../estados'

/** Setas do mapa. O aria-label usa os nomes das etapas (nunca o id técnico) para o leitor de tela. */
export function montarEdges(
  grafo: FluxoGrafo,
  catalogo: { tipo: string; rotulo?: string }[],
  selecionado: string | null,
): Edge[] {
  const nomes = new Map(rotulosEtapas(grafo.nodes, catalogo).map((e) => [e.id, e.rotulo]))
  return grafo.edges.map((e) => {
    const ligadaSelecao = selecionado !== null && (e.de === selecionado || e.para === selecionado)
    const saida = ROTULO_HANDLE[e.handle] ?? e.handle
    return {
      id: e.id,
      source: e.de,
      target: e.para,
      sourceHandle: e.handle,
      type: 'fluxo',
      label: saida,
      ariaLabel: `Seta da etapa ${nomes.get(e.de) ?? 'sem nome'} para a etapa ${nomes.get(e.para) ?? 'sem nome'}, saída ${saida}`,
      style: { stroke: ligadaSelecao ? 'var(--color-salvia)' : 'var(--color-linha-campo)', strokeWidth: ligadaSelecao ? 2 : 1.5 },
    }
  })
}
