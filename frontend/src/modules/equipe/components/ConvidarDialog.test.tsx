// Convite com uma loja só: a loja já vem marcada e o botão funciona sem marcar nada (cida r4).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ConvidarDialog } from './ConvidarDialog'

function renderizar(lojas: { id: string; nome: string }[], onConfirmar = vi.fn()) {
  render(
    <ConvidarDialog
      aberto
      lojas={lojas}
      carregando={false}
      erro={null}
      link={null}
      onConfirmar={onConfirmar}
      onFechar={() => undefined}
    />,
  )
  return onConfirmar
}

describe('ConvidarDialog: loja marcada', () => {
  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(() => cleanup())

  it('conta com 1 loja: a loja vem marcada e o convite sai sem marcar nada', () => {
    const onConfirmar = renderizar([{ id: 'loja-1', nome: 'Marmitaria da Cida' }])
    expect((screen.getByLabelText('Marmitaria da Cida') as HTMLInputElement).checked).toBe(true)
    fireEvent.change(screen.getByPlaceholderText('nome@exemplo.com'), { target: { value: 'ana@x.lab' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect(onConfirmar).toHaveBeenCalledWith({ email: 'ana@x.lab', papel: 'gerente', lojaIds: ['loja-1'] })
  })

  it('conta com 2 lojas: nenhuma vem marcada e pede para escolher', () => {
    const onConfirmar = renderizar([
      { id: 'loja-1', nome: 'Loja A' },
      { id: 'loja-2', nome: 'Loja B' },
    ])
    expect((screen.getByLabelText('Loja A') as HTMLInputElement).checked).toBe(false)
    fireEvent.change(screen.getByPlaceholderText('nome@exemplo.com'), { target: { value: 'ana@x.lab' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect(onConfirmar).not.toHaveBeenCalled()
    expect(screen.getByText('Escolha ao menos uma loja.')).toBeTruthy()
  })
})
