// Renderizador do canvas do fluxo (chunk pesado: React Flow, carregado sob demanda pelo FluxoCanvas).
// Lê o grafo (nodes = etapas, arestas = transições) e desenha com zoom, pan, minimapa e controles.
// Interação leve: selecionar uma etapa (abre a configuração ao lado) e arrastar para reposicionar
// (a posição volta para o grafo e vira rascunho, como qualquer alteração). A validade continua sendo
// do servidor; aqui só espelhamos os problemas (borda vermelha + selo) que a api devolve.
import { useEffect, useMemo } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useNodesState,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { FluxoGrafo, FluxoProblema } from '@/shared/contracts/_generated/fluxo'
import type { ItemCatalogo } from '../api'
import { ROTULO_HANDLE, rotuloNode } from '../estados'
import { montarEdges } from './edges'
import { MINIMAPA, ZOOM_MINIMO_LEGIVEL, posicoesDoMapa } from './layout'
import { EdgeFluxo } from './EdgeFluxo'
import { NodeFluxo, type FluxoNodeData, type FluxoRFNode } from './NodeFluxo'

interface Props {
  grafo: FluxoGrafo
  catalogo: ItemCatalogo[]
  problemas: FluxoProblema[]
  selecionado: string | null
  onSelecionar: (id: string | null) => void
}

// Textos da biblioteca para teclado e leitor de tela. O padrão é em inglês e fala em apagar e mover,
// que o mapa (só leitura) não faz.
const DESCRICAO_ETAPA = 'Aperte Enter ou Espaço para abrir a etapa na lista.'
const TEXTOS_DO_MAPA = {
  'node.a11yDescription.default': DESCRICAO_ETAPA,
  'node.a11yDescription.keyboardDisabled': DESCRICAO_ETAPA,
  'controls.ariaLabel': 'Controles do mapa',
  'controls.zoomIn.ariaLabel': 'Aproximar',
  'controls.zoomOut.ariaLabel': 'Afastar',
  'controls.fitView.ariaLabel': 'Ver o fluxo inteiro',
  'minimap.ariaLabel': 'Miniatura do fluxo',
  'handle.ariaLabel': 'Ponto de ligação',
}

function montarNodes(
  grafo: FluxoGrafo,
  catalogo: ItemCatalogo[],
  problemas: FluxoProblema[],
  selecionado: string | null,
): FluxoRFNode[] {
  const posicoes = posicoesDoMapa(grafo.nodes)
  return grafo.nodes.map((n, i) => {
    const item = catalogo.find((c) => c.tipo === n.tipo)
    const data: FluxoNodeData = {
      tipo: n.tipo,
      rotulo: rotuloNode(n.tipo, item?.rotulo),
      indice: i + 1,
      inicial: grafo.inicial === n.id,
      obrigatorio: item?.obrigatorio ?? false,
      irreversivel: item?.irreversivel ?? false,
      erros: problemas.filter((p) => p.node_id === n.id).length,
      handles: (item?.handles ?? []).map((h) => ({ id: h.id, rotulo: ROTULO_HANDLE[h.id] ?? h.rotulo })),
    }
    return {
      id: n.id,
      type: 'fluxo',
      position: posicoes.get(n.id) ?? { x: n.posicao.x, y: n.posicao.y },
      data,
      selected: selecionado === n.id,
    }
  })
}

export default function FluxoCanvasReactFlow({
  grafo,
  catalogo,
  problemas,
  selecionado,
  onSelecionar,
}: Props) {
  const nodeTypes = useMemo(() => ({ fluxo: NodeFluxo }), [])
  const edgeTypes = useMemo(() => ({ fluxo: EdgeFluxo }), [])
  const [nodes, setNodes, onNodesChange] = useNodesState<FluxoRFNode>(
    montarNodes(grafo, catalogo, problemas, selecionado),
  )

  // Reconstrói os nodes quando a ESTRUTURA/dados mudam (tipo, inicial, problemas, seleção). As
  // posições não entram na assinatura: arrastar não dispara reconstrução (evita o node "pular" de
  // volta). Restaurar versão remonta o editor inteiro (key no EditorFluxo), então relê as posições.
  const assinatura = useMemo(
    () =>
      JSON.stringify(
        grafo.nodes.map((n) => [
          n.id,
          n.tipo,
          grafo.inicial === n.id,
          problemas.filter((p) => p.node_id === n.id).length,
        ]),
      ) + `|${selecionado}`,
    [grafo.nodes, grafo.inicial, problemas, selecionado],
  )
  useEffect(() => {
    setNodes(montarNodes(grafo, catalogo, problemas, selecionado))
    // Só a assinatura decide a reconstrução; as demais deps são lidas de forma estável.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinatura])

  const edges = useMemo(() => montarEdges(grafo, catalogo, selecionado), [grafo, catalogo, selecionado])

  return (
    <div
      className="size-full"
      style={{ width: '100%', height: '100%' }}
      // A biblioteca só "seleciona" a etapa com o teclado: aqui ela abre, como no toque.
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        const etapa = e.target as HTMLElement
        if (!etapa.classList.contains('react-flow__node')) return
        e.preventDefault()
        onSelecionar(etapa.dataset.id ?? null)
      }}
    >
    <ReactFlow<FluxoRFNode>
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onNodeClick={(_e, node) => onSelecionar(node.id)}
      onPaneClick={() => onSelecionar(null)}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable
      edgesFocusable={false}
      ariaLabelConfig={TEXTOS_DO_MAPA}
      fitView
      fitViewOptions={{ padding: 0.15, minZoom: ZOOM_MINIMO_LEGIVEL, maxZoom: 1.1 }}
      onInit={(rf) => window.requestAnimationFrame(() => void rf.fitView({ padding: 0.15, minZoom: ZOOM_MINIMO_LEGIVEL, maxZoom: 1.1 }))}
      minZoom={0.2}
      maxZoom={1.75}
      proOptions={{ hideAttribution: false }}
    >
      <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--color-linha)" />
      {/* A folha da biblioteca vence as classes: no toque, o botão de 26 px precisa do "!". */}
      <Controls showInteractive={false} className="pointer-coarse:[&_button]:!h-11 pointer-coarse:[&_button]:!w-11" />
      <MiniMap
        style={MINIMAPA}
        pannable
        zoomable
        nodeColor={(n) => ((n.data as FluxoNodeData)?.inicial ? 'var(--color-salvia)' : 'var(--color-linha-campo)')}
        maskColor="color-mix(in srgb, var(--color-papel-2) 60%, transparent)"
      />
    </ReactFlow>
    </div>
  )
}
