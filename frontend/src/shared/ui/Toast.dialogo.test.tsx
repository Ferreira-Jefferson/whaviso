// Um <dialog> modal deixa inerte o que está fora dele. O aviso com "Desfazer" precisa ficar DENTRO do
// diálogo aberto para continuar clicável; sem diálogo aberto, fica no body.
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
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
