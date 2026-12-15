// Cida r4 (P3): o texto do Mover só promete "voltar" quando a api oferece voltar uma etapa.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { MoverPedidoDialog } from './MoverPedidoDialog'

const card = (status: PedidoCard['status'], destinos: PedidoCard['destinos']): PedidoCard =>
  ({ id: 'x', codigo: '261215-001', status, modalidade: 'entrega', destinos }) as PedidoCard

describe('MoverPedidoDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  })
  afterEach(cleanup)

  it('só avanço: não diz que dá para voltar', () => {
    render(<MoverPedidoDialog card={card('novo', ['em_preparo'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText('Para onde vai o pedido?')).toBeTruthy()
    expect(screen.queryByText(/voltar/i)).toBeNull()
    expect(screen.getByText('Avançar')).toBeTruthy()
  })

  it('com retomada de problema: oferece voltar e diz isso', () => {
    render(<MoverPedidoDialog card={card('problema', ['em_preparo'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText(/Dá para voltar uma etapa também/)).toBeTruthy()
    expect(screen.getByText('Voltar')).toBeTruthy()
  })
})
