// Fluxo de LGPD: a operadora informa telefone e motivo, confirma, e o corpo enviado leva só telefone
// e motivo (decisão 16). Sem a permissão, a api responde 403 e a tela mostra o erro.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { criarQueryClient } from '@/app/query_client'
import { AnonimizarCliente } from './AnonimizarCliente'


let proibido = false

function montar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <AnonimizarCliente />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('AnonimizarCliente', () => {
  beforeEach(() => {
    localStorage.clear()
    proibido = false
    // jsdom não implementa <dialog>.showModal.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/plataforma-lgpd/anonimizar-cliente') && proibido) {
          return new Response(JSON.stringify({ error: { code: 'proibido', message: 'Sem permissão' } }), { status: 403 })
        }
        if (url.endsWith('/plataforma-lgpd/anonimizar-cliente') && init?.method === 'POST') {
          return new Response(JSON.stringify({ lojas_anonimizadas: 2, enderecos_anonimizados: 2, pedidos_mantidos: 3 }), { status: 200 })
        }
        return new Response('{}', { status: 200 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('anonimiza só com telefone e motivo e mostra o resultado', async () => {
    montar()
    expect(screen.queryByLabelText(/buscar a conta/i)).toBeNull()
    fireEvent.change(screen.getByLabelText(/telefone do cliente/i), { target: { value: '(11) 98765-4321' } })
    fireEvent.change(screen.getByLabelText(/motivo/i), { target: { value: 'pedido do titular' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anonimizar cliente' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Anonimizar' }))
    expect(await screen.findByText(/em 2 loja\(s\)\. 2 endereço\(s\) limpo\(s\) e 3 pedido\(s\) mantido\(s\)/)).toBeTruthy()
    const chamada = vi.mocked(fetch).mock.calls.find((c) => String(c[0]).endsWith('/plataforma-lgpd/anonimizar-cliente'))!
    expect(JSON.parse(String((chamada[1] as RequestInit).body))).toEqual({
      telefone: '(11) 98765-4321',
      motivo: 'pedido do titular',
    })
  })

  it('sem a permissão a api nega e a tela mostra o motivo', async () => {
    proibido = true
    montar()
    fireEvent.change(screen.getByLabelText(/telefone do cliente/i), { target: { value: '(11) 98765-4321' } })
    fireEvent.change(screen.getByLabelText(/motivo/i), { target: { value: 'pedido do titular' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anonimizar cliente' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Anonimizar' }))
    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })
})
