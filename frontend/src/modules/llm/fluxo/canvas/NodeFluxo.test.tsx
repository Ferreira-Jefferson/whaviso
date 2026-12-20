import { render, screen } from '@testing-library/react'
import { ReactFlowProvider } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import { CartaoNode } from '../components/CartaoNode'
import { NodeFluxo } from './NodeFluxo'

describe('id técnico da etapa', () => {
  it('não aparece no mapa, só o nome', () => {
    const props = {
      id: 'pedir_categoria',
      selected: false,
      data: { tipo: 'pedir_categoria', rotulo: 'Escolher categoria', indice: 2, inicial: false, obrigatorio: false, irreversivel: false, erros: 0, handles: [] },
    } as unknown as Parameters<typeof NodeFluxo>[0]
    render(
      <ReactFlowProvider>
        <NodeFluxo {...(props as Parameters<typeof NodeFluxo>[0])} />
      </ReactFlowProvider>,
    )
    expect(screen.getByText('Escolher categoria')).toBeTruthy()
    expect(screen.queryByText('pedir_categoria')).toBeNull()
  })

  it('nome comprido quebra em até 2 linhas em vez de cortar com reticências', () => {
    const props = {
      id: 'x',
      selected: false,
      data: { tipo: 'pedir_endereco', rotulo: 'Endereço de entrega', indice: 3, inicial: false, obrigatorio: false, irreversivel: false, erros: 0, handles: [] },
    } as unknown as Parameters<typeof NodeFluxo>[0]
    render(
      <ReactFlowProvider>
        <NodeFluxo {...(props as Parameters<typeof NodeFluxo>[0])} />
      </ReactFlowProvider>,
    )
    const nome = screen.getByText('Endereço de entrega')
    expect(nome.className).toContain('line-clamp-2')
    expect(nome.className).not.toContain('truncate')
  })

  it('não aparece na lista, só o nome', () => {
    const node = { id: 'pedir_categoria', tipo: 'pedir_categoria', config: {}, posicao: { x: 0, y: 0 } }
    render(
      <CartaoNode
        node={node}
        grafo={{ inicial: 'pedir_categoria', nodes: [node], edges: [] }}
        catalogo={[]}
        problemas={[]}
        indice={1}
        podeEditar
        onTrocarTipo={() => {}}
        onConfig={() => {}}
        onTransicao={() => {}}
        onInicial={() => {}}
        onRemover={() => {}}
      />,
    )
    expect(screen.getByText('Escolher categoria')).toBeTruthy()
    expect(screen.queryByText('pedir_categoria')).toBeNull()
  })
})
