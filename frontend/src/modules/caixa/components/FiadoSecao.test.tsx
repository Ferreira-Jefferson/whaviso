// Cida r5: a baixa do fiado não presume o gênero do cliente ("Como ele pagou?").
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api', () => ({
  useFiado: () => ({
    isPending: false, isError: false, isSuccess: true, refetch: vi.fn(),
    data: {
      total_centavos: 3100,
      itens: [{ pedido_id: 'p1', codigo: '261215-004', cliente_id: 'c1', cliente_nome: 'Dona Lourdes', total_centavos: 3100, fiado_em: '2026-12-15T15:00:00.000Z' }],
    },
  }),
  useMarcarFiado: () => ({ mutate: vi.fn(), isPending: false }),
  useFiadoCandidatos: () => ({ isPending: false, isError: false, isSuccess: true, data: { itens: [] }, refetch: vi.fn() }),
}))
vi.mock('@/shared/fiado/api', () => ({ useBaixaFiado: () => ({ mutate: vi.fn(), isPending: false }) }))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import { FiadoSecao } from './FiadoSecao'

describe('FiadoSecao', () => {
  afterEach(cleanup)
  // jsdom não implementa <dialog>.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }

  it('a baixa pede a forma de pagamento sem dizer "ele"', () => {
    render(<FiadoSecao />)
    fireEvent.click(screen.getByRole('button', { name: 'Dar baixa' }))
    expect(screen.getByText(/Dona Lourdes pagou o pedido 261215-004/)).toBeTruthy()
    expect(screen.getByText(/Escolha a forma de pagamento\./)).toBeTruthy()
    expect(screen.queryByText(/Como ele pagou/)).toBeNull()
  })
})
