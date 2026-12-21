import { describe, expect, it } from 'vitest'
import { montarEdges } from './edges'

describe('setas do mapa do fluxo', () => {
  it('o aria-label usa os nomes das etapas, em português e sem id técnico', () => {
    const grafo = {
      inicial: 'saudacao',
      nodes: [
        { id: 'saudacao', tipo: 'saudacao', config: {}, posicao: { x: 0, y: 0 } },
        { id: 'pedir_categoria', tipo: 'pedir_categoria', config: {}, posicao: { x: 0, y: 0 } },
      ],
      edges: [{ id: 'e1', de: 'saudacao', para: 'pedir_categoria', handle: 'proximo' }],
    } as unknown as Parameters<typeof montarEdges>[0]
    const [seta] = montarEdges(grafo, [{ tipo: 'saudacao', rotulo: 'Saudação' }, { tipo: 'pedir_categoria', rotulo: 'Escolher categoria' }], null)
    const rotulo = (seta as { ariaLabel?: string }).ariaLabel ?? ''
    expect(rotulo).not.toMatch(/Edge from|pedir_categoria/)
    expect(rotulo).toContain('Saudação')
    expect(rotulo).toContain('Escolher categoria')
  })

  it('o rótulo da seta chega ao EdgeFluxo como texto da saída', () => {
    const grafo = {
      inicial: 'a',
      nodes: [{ id: 'a', tipo: 'saudacao', config: {}, posicao: { x: 0, y: 0 } }, { id: 'b', tipo: 'saudacao', config: {}, posicao: { x: 0, y: 0 } }],
      edges: [{ id: 'e1', de: 'a', para: 'b', handle: 'proximo' }],
    } as unknown as Parameters<typeof montarEdges>[0]
    const [seta] = montarEdges(grafo, [], null)
    expect(seta!.type).toBe('fluxo')
    expect(typeof seta!.label).toBe('string')
  })
})
