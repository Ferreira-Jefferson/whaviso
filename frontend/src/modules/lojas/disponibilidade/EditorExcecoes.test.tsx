// Desativar exceção de feriado é reversível: desativa na hora e oferece Desfazer, sem confirmação.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const desativarMutate = vi.fn()
const criarMutate = vi.fn()
vi.mock('./api', () => ({
  useCriarExcecao: () => ({ mutate: criarMutate, isPending: false }),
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
    criarMutate.mockClear()
  })

  it('o X desativa na hora, sem confirmação, e o Desfazer recria a mesma exceção', () => {
    render(
      <ToastProvider>
        <EditorExcecoes itens={[ex]} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: /Desativar exceção de/ }))
    expect(desativarMutate).toHaveBeenCalledTimes(1)
    expect(desativarMutate.mock.calls[0]![0]).toEqual({ id: 'e1' })
    // A api respondeu: aparece o aviso com Desfazer.
    act(() => desativarMutate.mock.calls[0]![1].onSuccess())
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(criarMutate).toHaveBeenCalledTimes(1)
    expect(criarMutate.mock.calls[0]![0]).toEqual({ data: '2026-12-25', fechado: true, motivo: 'Natal' })
  })
})
