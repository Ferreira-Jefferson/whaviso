// Um <dialog> modal deixa inerte o que está fora dele. O aviso com "Desfazer" precisa ficar DENTRO do
// diálogo aberto para continuar clicável; sem diálogo aberto, fica no body.
import { fireEvent, render, screen } from '@testing-library/react'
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
})
