import type { Edge } from '@xyflow/react'
import type { FluxoGrafo } from '@/shared/contracts/_generated/fluxo'
import { TAMANHO_ROTULO_SAIDA } from './layout'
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
      type: 'smoothstep',
      label: saida,
      ariaLabel: `Seta da etapa ${nomes.get(e.de) ?? 'sem nome'} para a etapa ${nomes.get(e.para) ?? 'sem nome'}, saída ${saida}`,
      labelBgPadding: [6, 2] as [number, number],
      labelBgBorderRadius: 8,
      labelBgStyle: { fill: '#faf7f0', fillOpacity: 0.9 },
      labelStyle: { fill: '#5c6b62', fontSize: TAMANHO_ROTULO_SAIDA, fontFamily: 'Karla, system-ui, sans-serif' },
      style: { stroke: ligadaSelecao ? '#1e4d3b' : '#c9c0ac', strokeWidth: ligadaSelecao ? 2 : 1.5 },
    }
  })
}
