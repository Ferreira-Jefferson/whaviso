// Seta do mapa. O rótulo vai numa camada HTML (EdgeLabelRenderer) acima dos cartões, com fundo
// opaco, colado na saída de origem, dentro do vão entre cartões. No SVG da seta ele ficava por
// baixo dos cartões e saía cortado ("rar pedid"). Ver posicaoRotulo.
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from '@xyflow/react'
import { LARGURA_MAXIMA_ROTULO, TAMANHO_ROTULO_SAIDA, posicaoRotulo } from './layout'

export function EdgeFluxo(props: EdgeProps) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, label, style, markerEnd, interactionWidth } = props
  const [caminho] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition })
  const pos = posicaoRotulo({ x: sourceX, y: sourceY })
  return (
    <>
      <BaseEdge path={caminho} style={style} markerEnd={markerEnd} interactionWidth={interactionWidth} />
      {label ? (
        <EdgeLabelRenderer>
          <div
            title={String(label)}
            className="nodrag nopan pointer-events-none absolute truncate rounded-input border border-linha bg-papel px-1.5 py-0.5 leading-tight text-tinta-2"
            style={{
              fontSize: TAMANHO_ROTULO_SAIDA,
              maxWidth: LARGURA_MAXIMA_ROTULO,
              zIndex: 1000,
              transform: `translate(0, -50%) translate(${pos.x}px, ${pos.y}px)`,
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}
