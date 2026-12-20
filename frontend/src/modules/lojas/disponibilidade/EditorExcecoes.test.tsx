// Desativar exceção de feriado pede confirmação antes de chamar a api (marcos-r10-p3-excecao-sem-confirmar).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const desativarMutate = vi.fn()
vi.mock('./api', () => ({
  useCriarExcecao: () => ({ mutate: vi.fn(), isPending: false }),
  useDesativarExcecao: () => ({ mutate: desativarMutate, isPending: false, variables: undefined }),
}))

import { ToastProvider } from '@/shared/ui'
import { EditorExcecoes } from './EditorExcecoes'
import type { Excecao } from './api'

const ex = { id: 'e1', data: '2026-12-25', fechado: true, ativo: true, motivo: 'Natal' } as Excecao

describe('EditorExcecoes', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(() => {
    cleanup()
    desativarMutate.mockClear()
  })

  it('o X só abre a confirmação; desativa depois de confirmar', () => {
    render(
      <ToastProvider>
        <EditorExcecoes itens={[ex]} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: /Desativar exceção de/ }))
    expect(desativarMutate).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Desativar' }))
    expect(desativarMutate).toHaveBeenCalledTimes(1)
    expect(desativarMutate.mock.calls[0]![0]).toEqual({ id: 'e1' })
  })

  it('patricia-r14: o aviso abre fora de qualquer <dialog> da loja, para receber o clique', () => {
    render(
      <ToastProvider>
        <dialog open>
          <EditorExcecoes itens={[ex]} />
        </dialog>
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: /Desativar exceção de/ }))
    const aviso = screen.getByText('Desativar exceção?').closest('dialog')!
    expect(aviso.parentElement).toBe(document.body)
  })
})
