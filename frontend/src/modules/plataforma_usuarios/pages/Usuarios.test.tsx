// Fechar a ficha da conta tira `?conta=` da URL, senão ela reabre ao voltar de outra aba (helena-r11-003).
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { criarQueryClient } from '@/app/query_client'
import Usuarios from './Usuarios'

function Busca() {
  return <span data-testid="busca">{useLocation().search}</span>
}

describe('Usuarios: ficha aberta por ?conta=', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/plataforma-painel/eu')) {
          return new Response(JSON.stringify({ operador: true, papel: 'x', permissoes: ['usuarios_plataforma:ver'] }), { status: 200 })
        }
        return new Response(JSON.stringify({ itens: [], proximoCursor: null }), { status: 200 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('Fechar remove o parâmetro conta da URL e mantém os outros', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/usuarios?conta=11111111-1111-4111-8111-111111111111&x=1']}>
            <Usuarios />
            <Busca />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    )
    expect(screen.getByTestId('busca').textContent).toContain('conta=')
    const dialogo = await screen.findByRole('dialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(screen.getByTestId('busca').textContent).toBe('?x=1'))
  })
})
