// Guarda de tela: papel sem lgpd:anonimizar vê o aviso e não vê o formulário (helena-r18-002).
import { cleanup, render, screen } from '@testing-library/react'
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
import Lgpd from './Lgpd'

let permissoes: string[] = []

function montar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <Lgpd />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('Lgpd (guarda de tela)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/plataforma-painel/eu')) {
          return new Response(JSON.stringify({ operador: true, permissoes }), { status: 200 })
        }
        return new Response('{}', { status: 200 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('papel sem a permissão vê o aviso e não vê o formulário', async () => {
    permissoes = ['contas:ver']
    montar()
    expect(await screen.findByText('Acesso restrito', undefined, { timeout: 4000 })).toBeTruthy()
    expect(screen.queryByLabelText(/telefone do cliente/i)).toBeNull()
  })

  it('papel com a permissão vê o formulário', async () => {
    permissoes = ['lgpd:anonimizar']
    montar()
    expect(await screen.findByLabelText(/telefone do cliente/i, undefined, { timeout: 4000 })).toBeTruthy()
    expect(screen.queryByText('Acesso restrito')).toBeNull()
  })
})
