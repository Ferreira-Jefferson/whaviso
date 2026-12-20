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
      {
        id: 'c', nome: 'Escondidinho', categoria: 'Pratos', preco_centavos: 3800, pedivel: false,
        grupos: [{ id: 'g1', nome: 'Molho', obrigatorio: true, min_escolhas: 1, max_escolhas: 1, aplica_a_opcao_id: null, opcoes: [] }],
      },
      {
        id: 'd', nome: 'Bolo de aniversário', categoria: 'Bolos', preco_centavos: 0, pedivel: true,
        grupos: [{ id: 'g2', nome: 'Tamanho', tipo: 'tamanho', obrigatorio: true, min_escolhas: 1, max_escolhas: 1, aplica_a_opcao_id: null, opcoes: [{ id: 'o1', nome: '1 kg', preco_centavos: 9000, disponivel: true }, { id: 'o2', nome: '2 kg', preco_centavos: 16000, disponivel: true }] }],
      },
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

  it('bolo com preço pelos tamanhos mostra "a partir de", não R$ 0,00 (marcos-r12-006)', () => {
    render(<LancarItemDialog aberto comandaId="c1" onFechar={() => {}} />)
    expect(screen.getByText(/Bolo de aniversário \(a partir de R\$\s*90,00\)/)).toBeTruthy()
  })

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

  it('grupo obrigatório sem opção: diz o motivo certo, não "dia ou horário" (kenji-r6-001)', () => {
    render(<LancarItemDialog aberto comandaId="c1" onFechar={() => {}} />)
    expect(screen.getByText(/Escondidinho.*grupo obrigatório sem opções/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Item do cardápio'), { target: { value: 'c' } })
    expect(screen.getByText(/grupo obrigatório "Molho" não tem opções/)).toBeTruthy()
    expect(screen.queryByText(/Escondidinho não é vendido neste dia ou horário/)).toBeNull()
    expect((screen.getByRole('button', { name: 'Lançar' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
