// A janela "Sair da conta?" só existe enquanto está aberta.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/auth', () => ({ useSessao: () => ({ signOut: vi.fn() }) }))

import { BotaoSair } from './BotaoSair'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

afterEach(cleanup)

describe('BotaoSair', () => {
  it('sem clicar, nenhuma janela "Sair da conta?" na árvore', () => {
    render(<BotaoSair />)
    expect(screen.queryByText('Sair da conta?', { exact: true })).toBeNull()
    expect(document.querySelector('dialog')).toBeNull()
  })

  it('ao clicar em Sair, a janela aparece', () => {
    render(<BotaoSair />)
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    expect(screen.getByText('Sair da conta?')).toBeTruthy()
  })
})
