import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

// Peça de várias lojas, com teste próprio em shared/trazer_de_loja.
vi.mock('@/shared/trazer_de_loja', () => ({ TrazerDeLoja: () => null, AvisoSoDestaLoja: () => null }))
import { DesligarItemDialog } from './DesligarItemDialog'

describe('DesligarItemDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)

  it('oferece Acabou hoje como primeira opção e Desligar até eu religar como segunda', () => {
    const escolher = vi.fn()
    render(<DesligarItemDialog aberto nome="Pizza" onEscolher={escolher} onCancelar={() => {}} />)
    const botoes = screen.getAllByRole('button').map((b) => b.textContent)
    expect(botoes.indexOf('Acabou hoje')).toBeLessThan(botoes.indexOf('Desligar até eu religar'))
    fireEvent.click(screen.getByRole('button', { name: 'Acabou hoje' }))
    expect(escolher).toHaveBeenCalledWith('hoje')
    fireEvent.click(screen.getByRole('button', { name: 'Desligar até eu religar' }))
    expect(escolher).toHaveBeenCalledWith('ate_religar')
  })
})
