// Zona: o valor pago ao motoboy é opcional. Vazio vale R$ 0,00 e a zona salva.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/shared/ui'

const criar = vi.fn()
vi.mock('./api', () => ({
  useCriarZona: () => ({ mutate: criar, isPending: false }),
  useAtualizarZona: () => ({ mutate: vi.fn(), isPending: false }),
  useAlternarZona: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/shared/mapa', () => ({
  SeletorArea: () => null,
  useCentroLoja: () => ({ data: undefined }),
}))

import { ZonaDialog } from './ZonaDialog'

describe('ZonaDialog: valor do motoboy opcional', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => criar.mockReset())
  afterEach(cleanup)

  it('salva com o valor do motoboy vazio e envia R$ 0,00 (0 centavos)', () => {
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    fireEvent.change(screen.getByPlaceholderText('Ex.: Centro'), { target: { value: 'Centro' } })
    fireEvent.change(screen.getByPlaceholderText('Ex.: Vila Madalena'), { target: { value: 'Centro' } })
    const dinheiro = screen.getAllByPlaceholderText('R$ 0,00')
    fireEvent.change(dinheiro[0]!, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(criar).toHaveBeenCalledTimes(1)
    expect(criar.mock.calls[0]![0]).toMatchObject({ tipo: 'bairro', taxa_cliente_centavos: 500, valor_motoboy_centavos: 0 })
  })
})
