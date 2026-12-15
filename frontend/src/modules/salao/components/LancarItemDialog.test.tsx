// LancarItemDialog: item fora do dia aparece como indisponível e o botão Lançar fica travado (kenji-r3 P3).
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LancarItemDialog } from './LancarItemDialog'

const lancar = vi.fn()
vi.mock('../api', () => ({
  useLancarItem: () => ({ mutateAsync: lancar, isPending: false }),
  useItensCardapio: () => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
    data: [
      { id: 'a', nome: 'PF', categoria: 'Pratos', preco_centavos: 2500, pedivel: true, grupos: [] },
      { id: 'b', nome: 'Feijoada', categoria: 'Pratos', preco_centavos: 4000, pedivel: false, grupos: [] },
    ],
  }),
}))

describe('LancarItemDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)

  it('marca o item fora do dia na lista e trava o Lançar ao escolhê-lo', () => {
    render(<LancarItemDialog aberto comandaId="c1" onFechar={() => {}} />)
    expect(screen.getByText(/Feijoada.*indisponível agora/)).toBeTruthy()
    const lancarBtn = screen.getByRole('button', { name: 'Lançar' }) as HTMLButtonElement
    expect(lancarBtn.disabled).toBe(false)

    fireEvent.change(screen.getByLabelText('Item do cardápio'), { target: { value: 'b' } })
    expect(screen.getByText(/Feijoada não é vendido neste dia ou horário/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Lançar' }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('Item do cardápio'), { target: { value: 'a' } })
    expect((screen.getByRole('button', { name: 'Lançar' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
