// CategoriaDialog: Enter no campo Nome salva, como o botão (rodada 4, P3).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CategoriaDialog } from './CategoriaDialog'

const criar = vi.fn(async () => ({ id: 'c1' }))
vi.mock('../api', () => ({
  useCriarCategoria: () => ({ mutateAsync: criar, isPending: false }),
  useAtualizarCategoria: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

describe('CategoriaDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)
  beforeEach(() => criar.mockClear())

  it('Enter no Nome salva a categoria', async () => {
    const fechar = vi.fn()
    render(<CategoriaDialog aberto categoria={null} onFechar={fechar} />)
    const nome = screen.getByPlaceholderText('Ex.: Pizzas')
    fireEvent.change(nome, { target: { value: 'Bebidas' } })
    fireEvent.keyDown(nome, { key: 'Enter' })
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ nome: 'Bebidas', descricao: null }))
    await waitFor(() => expect(fechar).toHaveBeenCalled())
  })

  it('Cancelar fecha sem salvar', () => {
    const fechar = vi.fn()
    render(<CategoriaDialog aberto categoria={null} onFechar={fechar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(fechar).toHaveBeenCalledTimes(1)
    expect(criar).not.toHaveBeenCalled()
  })
})
