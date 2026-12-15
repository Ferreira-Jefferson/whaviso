// Cida r4 (P3): o texto do Mover só promete "voltar" quando a api oferece voltar uma etapa.
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { MoverPedidoDialog } from './MoverPedidoDialog'

const card = (status: PedidoCard['status'], destinos: PedidoCard['destinos']): PedidoCard =>
  ({ id: 'x', codigo: '261215-001', status, modalidade: 'entrega', destinos }) as PedidoCard

const renderDialog = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('MoverPedidoDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  })
  afterEach(cleanup)

  it('só avanço: não diz que dá para voltar', () => {
    renderDialog(<MoverPedidoDialog card={card('novo', ['em_preparo'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText('Para onde vai o pedido?')).toBeTruthy()
    expect(screen.queryByText(/voltar/i)).toBeNull()
    expect(screen.getByText('Avançar')).toBeTruthy()
  })

  it('com problema: todos os destinos dizem Retomar, nenhum diz Voltar', () => {
    renderDialog(<MoverPedidoDialog card={card('problema', ['em_preparo', 'pronto', 'saiu_entrega', 'entregue'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText(/Em que etapa ele volta ao fluxo/)).toBeTruthy()
    expect(screen.getAllByText('Retomar')).toHaveLength(4)
    expect(screen.queryByText('Voltar')).toBeNull()
  })

  it('entrega pronta sem motoboy: explica e leva a Entregas', () => {
    renderDialog(<MoverPedidoDialog card={card('pronto', [])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText(/escolha o motoboy/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir para Entregas' }).getAttribute('href')).toBe('/despacho')
  })
})
