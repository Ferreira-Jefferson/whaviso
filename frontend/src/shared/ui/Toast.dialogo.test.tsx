// Um <dialog> modal deixa inerte o que está fora dele. O aviso com "Desfazer" precisa ficar DENTRO do
// diálogo aberto para continuar clicável; sem diálogo aberto, fica no body.
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'
import { ToastProvider, useToast } from './Toast'

function Disparo({ aoDesfazer }: { aoDesfazer: () => void }) {
  const { mostrarToast } = useToast()
  return (
    <button type="button" onClick={() => mostrarToast('Feito', { acao: { rotulo: 'Desfazer', aoClicar: aoDesfazer } })}>
      disparar
    </button>
  )
}

describe('Toast e diálogo aberto', () => {
  it('com um diálogo aberto, o aviso mora dentro dele e o Desfazer funciona', () => {
    const aoDesfazer = vi.fn()
    render(
      <ToastProvider>
        <dialog open data-testid="dlg">
          <Disparo aoDesfazer={aoDesfazer} />
        </dialog>
      </ToastProvider>,
    )
    fireEvent.click(screen.getByText('disparar'))
    const desfazer = screen.getByRole('button', { name: 'Desfazer' })
    expect(screen.getByTestId('dlg').contains(desfazer)).toBe(true)
    fireEvent.click(desfazer)
    expect(aoDesfazer).toHaveBeenCalledOnce()
  })

  it('outra janela abre por cima, mesmo escrita antes na página: o aviso vai para ela e volta', async () => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute('open') }
    function Tela() {
      const [cima, setCima] = useState(false)
      return (
        <>
          <Dialog aberto={cima} onFechar={() => setCima(false)} titulo="De cima">
            <button type="button" onClick={() => setCima(false)}>fechar de cima</button>
          </Dialog>
          <Dialog aberto onFechar={() => {}} titulo="De baixo">
            <Disparo aoDesfazer={() => {}} />
            <button type="button" onClick={() => setCima(true)}>abrir de cima</button>
          </Dialog>
        </>
      )
    }
    render(<ToastProvider><Tela /></ToastProvider>)
    const casa = () => screen.getByRole('button', { name: 'Desfazer' }).closest('dialog')?.querySelector('h2')?.textContent
    fireEvent.click(screen.getByText('disparar'))
    expect(casa()).toBe('De baixo')
    fireEvent.click(screen.getByText('abrir de cima'))
    await waitFor(() => expect(casa()).toBe('De cima'))
    fireEvent.click(screen.getByText('fechar de cima'))
    await waitFor(() => expect(casa()).toBe('De baixo'))
  })

  it('a janela sai da página depois do aviso: o aviso continua na tela', async () => {
    function Tela() {
      const [aberta, setAberta] = useState(true)
      return (
        <>
          {aberta && <dialog open><Disparo aoDesfazer={() => {}} /></dialog>}
          <button type="button" onClick={() => setAberta(false)}>tirar janela</button>
        </>
      )
    }
    render(<ToastProvider><Tela /></ToastProvider>)
    fireEvent.click(screen.getByText('disparar'))
    fireEvent.click(screen.getByText('tirar janela'))
    const desfazer = await screen.findByRole('button', { name: 'Desfazer' })
    expect(desfazer.closest('dialog')).toBeNull()
  })

  it('sem diálogo aberto, o aviso fica no body', () => {
    render(
      <ToastProvider>
        <Disparo aoDesfazer={() => {}} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByText('disparar'))
    const desfazer = screen.getByRole('button', { name: 'Desfazer' })
    expect(desfazer.closest('dialog')).toBeNull()
  })

  it('o diálogo sai da tela junto com o aviso: o aviso vai para o body, sem erro', () => {
    // O jsdom não tem popover: simula o navegador, que lança erro num elemento fora da página.
    const proto = HTMLElement.prototype as unknown as { showPopover?: (this: HTMLElement) => void }
    proto.showPopover = function (this: HTMLElement) {
      if (!this.isConnected) throw new DOMException('popover solto', 'InvalidStateError')
    }
    function Criar() {
      const { mostrarToast } = useToast()
      const [criado, setCriado] = useState(false)
      if (criado) return <p>editor</p>
      return (
        <dialog open>
          <button
            type="button"
            onClick={() => {
              setCriado(true)
              mostrarToast('Criado')
            }}
          >
            criar
          </button>
        </dialog>
      )
    }
    try {
      render(
        <ToastProvider>
          <Criar />
        </ToastProvider>,
      )
      fireEvent.click(screen.getByText('criar'))
      expect(screen.getByText('editor')).toBeTruthy()
      expect(screen.getByText('Criado').closest('dialog')).toBeNull()
    } finally {
      delete proto.showPopover
    }
  })
})
