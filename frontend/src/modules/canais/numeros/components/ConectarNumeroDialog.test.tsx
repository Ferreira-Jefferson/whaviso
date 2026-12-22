// cida-r6-001, patricia-r6-002, kenji-r6-p3-04: a janela da Meta nunca prende o dono em "Carregando".
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/tenant', () => ({
  useLojaAtiva: () => ({ id: 'loja-1', nome: 'Loja 1' }),
}))

const estado = vi.hoisted(() => ({
  carregando: false,
  lancar: vi.fn(),
  cancelar: vi.fn(),
}))

vi.mock('@/shared/meta_signup', () => ({
  ConexaoCanceladaError: class extends Error {},
  useEmbeddedSignup: () => ({
    disponivel: true,
    carregando: estado.carregando,
    lancar: estado.lancar,
    cancelar: estado.cancelar,
  }),
}))

import { ConectarNumeroDialog } from './ConectarNumeroDialog'

function abrir(onFechar = vi.fn()) {
  render(
    <ConectarNumeroDialog
      aberto
      modo="conectar"
      carregando={false}
      erro={null}
      onConfirmar={vi.fn()}
      onFechar={onFechar}
    />,
  )
  return onFechar
}

beforeEach(() => {
  // jsdom não implementa <dialog>.showModal.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
  }
})

afterEach(() => {
  cleanup()
  estado.carregando = false
  estado.lancar.mockReset()
  estado.cancelar.mockReset()
})

describe('ConectarNumeroDialog: janela da Meta', () => {
  it('com a janela da Meta aberta, o Cancelar e o passo a passo manual continuam ativos', async () => {
    estado.carregando = true
    const onFechar = abrir()
    expect(screen.getByText(/Aguardando a janela da Meta/)).toBeTruthy()
    const cancelar = screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement
    expect(cancelar.disabled).toBe(false)
    expect((screen.getByRole('button', { name: /passo a passo manual/ }) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(cancelar)
    expect(estado.cancelar).toHaveBeenCalled()
    expect(onFechar).toHaveBeenCalled()
  })

  it('quando a Meta falha, mostra a mensagem e libera de novo o botão', async () => {
    estado.lancar.mockRejectedValue(new Error('Não deu para abrir a janela da Meta. Use o passo a passo manual.'))
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Conectar com a Meta' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Não deu para abrir a janela da Meta/))
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('depois da falha, o botão sai de "Carregando" e vira "Tentar de novo", que chama a Meta outra vez', async () => {
    estado.lancar.mockRejectedValueOnce(new Error('A janela da Meta não abriu. Libere pop-ups para este site e tente de novo.'))
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Conectar com a Meta' }))
    const tentar = (await screen.findByRole('button', { name: 'Tentar de novo' })) as HTMLButtonElement
    expect(tentar.disabled).toBe(false)
    expect(tentar.getAttribute('aria-busy')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Conectar com a Meta' })).toBeNull()
    estado.lancar.mockReturnValue(new Promise(() => undefined))
    fireEvent.click(tentar)
    await waitFor(() => expect(estado.lancar).toHaveBeenCalledTimes(2))
    // A nova tentativa limpa o erro antigo.
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })
})
