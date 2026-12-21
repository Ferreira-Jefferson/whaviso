// Seta do mapa: smoothstep com o rótulo fora dos cartões. A seta de volta passa por trás dos
// cartões, então o rótulo no meio do caminho ficava coberto ("rar pedid"). Ver posicaoRotulo.
import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react'
import { posicaoRotulo } from './layout'

export function EdgeFluxo(props: EdgeProps) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, label, labelStyle, labelBgStyle, labelBgPadding, labelBgBorderRadius, style, markerEnd, interactionWidth } = props
  const [caminho, cx, cy] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition })
  const pos = posicaoRotulo({ x: sourceX, y: sourceY }, { x: targetX, y: targetY }, { x: cx, y: cy })
  return (
    <BaseEdge
      path={caminho}
      labelX={pos.x}
      labelY={pos.y}
      label={label}
      labelStyle={labelStyle}
      labelShowBg
      labelBgStyle={labelBgStyle}
      labelBgPadding={labelBgPadding}
      labelBgBorderRadius={labelBgBorderRadius}
      style={style}
      markerEnd={markerEnd}
      interactionWidth={interactionWidth}
    />
  )
}
