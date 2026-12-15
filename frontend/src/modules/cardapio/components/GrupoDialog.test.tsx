// GrupoDialog: grupo novo sem nenhum item marcado avisa antes de salvar (cida-r3-003).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GrupoDialog } from './GrupoDialog'

const criar = vi.fn(async () => ({ id: 'g1' }))
vi.mock('../api', () => ({
  useCriarGrupo: () => ({ mutateAsync: criar, isPending: false }),
  useAtualizarGrupo: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDefinirGruposDoItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCardapio: () => ({
    data: { categorias: [{ id: 'c1', nome: 'Marmitas', grupos: [], itens: [{ id: 'i1', nome: 'Marmita P', grupos: [] }] }] },
  }),
}))

describe('GrupoDialog sem item', () => {
  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)
  beforeEach(() => criar.mockClear())

  it('avisa no primeiro toque e só salva no segundo', async () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/Tamanho, Adicionais/), { target: { value: 'Mistura do dia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(screen.getByText(/Nenhum item marcado/)).toBeTruthy()
    expect(criar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar mesmo assim' }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
  })

  it('com item marcado salva direto, sem aviso', async () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/Tamanho, Adicionais/), { target: { value: 'Mistura' } })
    fireEvent.click(screen.getByLabelText('Marmita P'))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(/Nenhum item marcado/)).toBeNull()
  })
})
