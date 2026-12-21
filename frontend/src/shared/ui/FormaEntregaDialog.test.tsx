import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { FormaEntregaDialog } from './FormaEntregaDialog'

beforeAll(() => {
  // jsdom não implementa showModal/close.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

afterEach(cleanup)

describe('FormaEntregaDialog', () => {
  it('marca a forma informada e cada toque já escolhe a forma', () => {
    const onEscolher = vi.fn()
    render(
      <FormaEntregaDialog aberto codigo="LJ-001" formaInformada="pix" onEscolher={onEscolher} onCancelar={() => {}} />,
    )
    expect(screen.getByRole('button', { name: 'Pix (informada)' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Dinheiro' }).getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Fiado' }))
    expect(onEscolher).toHaveBeenCalledWith('fiado')
    fireEvent.click(screen.getByRole('button', { name: 'Pix (informada)' }))
    expect(onEscolher).toHaveBeenLastCalledWith('pix')
  })

  it('oferece dinheiro, pix, crédito, débito e fiado', () => {
    render(<FormaEntregaDialog aberto codigo={null} formaInformada={null} onEscolher={() => {}} onCancelar={() => {}} />)
    for (const nome of ['Dinheiro', 'Pix', 'Cartão de crédito', 'Cartão de débito', 'Fiado']) {
      expect(screen.getByRole('button', { name: nome })).toBeTruthy()
    }
  })
})
