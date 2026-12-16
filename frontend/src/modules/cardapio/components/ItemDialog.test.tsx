// ItemDialog: o switch "Só por encomenda" vai no corpo do item (leva 9).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ItemDialog } from './ItemDialog'

const criar = vi.fn<(corpo: unknown) => Promise<{ id: string }>>(async () => ({ id: 'i1' }))
const atualizar = vi.fn<(p: unknown) => Promise<{ id: string }>>(async () => ({ id: 'i1' }))
vi.mock('../api', () => ({
  useCriarItem: () => ({ mutateAsync: criar, isPending: false }),
  useAtualizarItem: () => ({ mutateAsync: atualizar, isPending: false }),
  useDefinirGruposDoItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGrupos: () => ({ data: [] }),
}))

const categorias = [{ id: 'c1', nome: 'Bolos', grupos: [] }]

describe('ItemDialog: só por encomenda', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)
  beforeEach(() => {
    criar.mockClear()
    atualizar.mockClear()
  })

  it('mostra a ajuda e envia so_encomenda ao criar', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    expect(screen.getByText(/só consegue pedir este item para outro dia/i)).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Bolo de festa' } })
    fireEvent.click(screen.getByLabelText(/Só por encomenda/i))
    fireEvent.click(screen.getByRole('button', { name: /salvar|criar|adicionar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
    expect(criar.mock.calls[0]![0]).toMatchObject({ nome: 'Bolo de festa', so_encomenda: true })
  })

  it('sem marcar, envia so_encomenda false', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Coxinha' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar|criar|adicionar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
    expect(criar.mock.calls[0]![0]).toMatchObject({ so_encomenda: false })
  })
})
