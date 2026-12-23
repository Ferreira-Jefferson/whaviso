import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeAll, expect, test } from 'vitest'
import { Dialog } from './Dialog'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
})

function Tela() {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setAberto(true)}>Abrir</button>
      {aberto && (
        <Dialog aberto onFechar={() => setAberto(false)} titulo="Janela" botaoFechar />
      )}
    </>
  )
}

test('janela desmontada ao fechar devolve o foco a quem abriu', async () => {
  render(<Tela />)
  const abrir = screen.getByRole('button', { name: 'Abrir' })
  abrir.focus()
  fireEvent.click(abrir)
  const fechar = screen.getByRole('button', { name: 'Fechar' })
  fechar.focus()
  fireEvent.click(fechar)
  await waitFor(() => expect(document.activeElement).toBe(abrir))
})
