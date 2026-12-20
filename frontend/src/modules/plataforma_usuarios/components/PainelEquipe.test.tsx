// Aba Equipe Whaviso: sem permissão, o aviso fala da equipe da plataforma e não do dono da loja
// (helena-r10-001).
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
import { PainelEquipe } from './PainelEquipe'

describe('PainelEquipe sem permissão', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: { code: 'forbidden', message: 'Sem permissão' } }), { status: 403 })),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('pede a um administrador da plataforma, não ao dono da loja', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <PainelEquipe />
        </AuthProvider>
      </QueryClientProvider>,
    )
    expect(await screen.findByText(/administrador da plataforma/, {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText(/dono da loja/)).toBeNull()
  })
})
