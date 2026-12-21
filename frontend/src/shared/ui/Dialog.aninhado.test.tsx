// Janela dentro de janela: fechar a de dentro (zona) não pode fechar a de fora (loja).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'

beforeAll(() => {
  // jsdom nao implementa showModal/close.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterEach(cleanup)

describe('Dialog aninhado', () => {
  it('o close do dialog de dentro não chama onFechar do de fora', () => {
    const fecharLoja = vi.fn()
    const fecharZona = vi.fn()
    render(
      <Dialog aberto onFechar={fecharLoja} titulo="Editar loja">
        <Dialog aberto onFechar={fecharZona} titulo="Nova zona">
          <span>campos</span>
        </Dialog>
      </Dialog>,
    )
    const interno = screen.getByText('campos').closest('dialog')!
    fireEvent(interno, new Event('close', { bubbles: false }))
    expect(fecharZona).toHaveBeenCalledTimes(1)
    expect(fecharLoja).not.toHaveBeenCalled()
  })

  it('cada janela tem o próprio id de título', () => {
    render(
      <>
        <Dialog aberto onFechar={() => undefined} titulo="Um" />
        <Dialog aberto onFechar={() => undefined} titulo="Dois" />
      </>,
    )
    const ids = ['Um', 'Dois'].map((nome) => screen.getByRole('heading', { name: nome, hidden: true }).id)
    expect(new Set(ids).size).toBe(2)
  })
})
