// Tema 30: o credor da conta é opcional; sem credor, "Para quem" é um texto livre.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const criar = vi.fn()
vi.mock('../api', () => ({
  useCriarConta: () => ({ mutate: criar, isPending: false }),
  useFornecedoresAtivos: () => ({ data: [{ id: 'f1', nome: 'Imobiliária' }], isPending: false }),
  usePessoasCredor: () => ({ data: [], isPending: false }),
}))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import { NovaContaDialog } from './NovaContaDialog'

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

afterEach(() => {
  cleanup()
  criar.mockReset()
})

function abrir() {
  render(
    <MemoryRouter>
      <NovaContaDialog aberto aoFechar={() => {}} />
    </MemoryRouter>,
  )
}

describe('NovaContaDialog', () => {
  it('abre sem credor e lança com o texto de "Para quem", sem credor_tipo nem credor_id', () => {
    abrir()
    expect(screen.queryByLabelText('Fornecedor')).toBeNull()
    fireEvent.change(screen.getByPlaceholderText('Ex.: Companhia de energia'), { target: { value: 'Companhia de luz' } })
    fireEvent.change(screen.getByLabelText(/Descrição/), { target: { value: 'Conta de luz' } })
    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '300' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    expect(criar).toHaveBeenCalledTimes(1)
    const corpo = criar.mock.calls[0]![0]
    expect(corpo).toMatchObject({ descricao: 'Conta de luz', para_quem: 'Companhia de luz' })
    expect(corpo).not.toHaveProperty('credor_tipo')
    expect(corpo).not.toHaveProperty('credor_id')
  })

  it('lança sem credor e sem "Para quem"', () => {
    abrir()
    fireEvent.change(screen.getByLabelText(/Descrição/), { target: { value: 'Internet' } })
    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    const corpo = criar.mock.calls[0]![0]
    expect(corpo).not.toHaveProperty('para_quem')
    expect(corpo).not.toHaveProperty('credor_id')
  })

  it('com fornecedor escolhido, envia o credor e não envia "Para quem"', () => {
    abrir()
    fireEvent.click(screen.getByRole('radio', { name: 'Fornecedor' }))
    expect(screen.queryByLabelText(/Para quem/)).toBeNull()
    fireEvent.change(screen.getByLabelText(/Descrição/), { target: { value: 'Embalagens' } })
    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    expect(criar.mock.calls[0]![0]).toMatchObject({ credor_tipo: 'fornecedor', credor_id: 'f1' })
  })
})
