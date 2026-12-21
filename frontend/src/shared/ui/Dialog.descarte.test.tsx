// Diálogo base: Esc, clique fora e Fechar perguntam antes de descartar só quando há mudança não salva.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { BotaoFecharDialog, Dialog } from './Dialog'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})
afterEach(cleanup)

function janela(sujo: boolean, onFechar = vi.fn()) {
  render(
    <Dialog aberto onFechar={onFechar} titulo="Novo" alteracaoNaoSalva={sujo} botaoFechar>
      <span>campos</span>
      <BotaoFecharDialog>Cancelar</BotaoFecharDialog>
    </Dialog>,
  )
  return { onFechar, el: screen.getByText('campos').closest('dialog')! }
}

describe('Dialog: descarte', () => {
  it('sem mudança, Esc e Fechar fecham direto', () => {
    const { onFechar, el } = janela(false)
    fireEvent(el, new Event('cancel'))
    fireEvent.click(screen.getByRole('button', { name: 'Fechar', hidden: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar', hidden: true }))
    expect(onFechar).toHaveBeenCalledTimes(3)
  })

  it('com mudança, Esc pergunta e só o Descartar fecha', () => {
    const { onFechar, el } = janela(true)
    fireEvent(el, new Event('cancel'))
    expect(onFechar).not.toHaveBeenCalled()
    expect(screen.getByText('Descartar o que você digitou?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Descartar', hidden: true }))
    expect(onFechar).toHaveBeenCalledTimes(1)
  })

  it('com mudança, Continuar editando não fecha', () => {
    const { onFechar } = janela(true)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar', hidden: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando', hidden: true }))
    expect(onFechar).not.toHaveBeenCalled()
  })
})
