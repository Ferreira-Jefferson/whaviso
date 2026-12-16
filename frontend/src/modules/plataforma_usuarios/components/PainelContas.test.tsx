// O botão "Novo usuário" só aparece para quem tem usuarios_plataforma:criar (helena-r8v-37).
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
import { PainelContas } from './PainelContas'

let permissoes: string[] = []

function montar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <PainelContas />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('PainelContas: botão Novo usuário', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/plataforma-painel/eu')) {
          return new Response(JSON.stringify({ operador: true, papel: 'x', permissoes }), { status: 200 })
        }
        return new Response(JSON.stringify({ itens: [], proximoCursor: null }), { status: 200 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('some para quem só vê usuários', async () => {
    permissoes = ['usuarios_plataforma:ver']
    montar()
    await vi.waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some((c) => String(c[0]).endsWith('/plataforma-painel/eu'))).toBe(true),
    )
    await new Promise((r) => setTimeout(r, 200))
    expect(screen.queryByRole('button', { name: /novo usuário/i })).toBeNull()
  })

  it('aparece para quem tem usuarios_plataforma:criar', async () => {
    permissoes = ['usuarios_plataforma:ver', 'usuarios_plataforma:criar']
    montar()
    expect(await screen.findByRole('button', { name: /novo usuário/i })).toBeTruthy()
  })
})
