// marcos-r12-007: as formas de pagamento do Salão têm os mesmos rótulos do Novo pedido.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ComandaPanel } from './ComandaPanel'

vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))
vi.mock('../api', () => ({
  useComanda: () => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
    data: { id: 'c1', mesa_nome: 'Mesa 1', aberta_em: '2026-12-20T15:00:00Z', observacoes: null, itens: [], total_centavos: 0 },
  }),
  useFecharComanda: () => ({ mutate: vi.fn(), isPending: false }),
}))

describe('ComandaPanel', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)

  it('usa os rótulos do Novo pedido nas formas de pagamento', () => {
    render(
      <MemoryRouter>
        <ComandaPanel comandaId="c1" aoLancarItem={() => {}} aoFechada={() => {}} aoVoltar={() => {}} />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Fechar comanda' }))
    const rotulos = screen.getAllByRole('option').map((o) => o.textContent)
    expect(rotulos).toEqual(['Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Pix', 'Outra forma'])
  })
})
