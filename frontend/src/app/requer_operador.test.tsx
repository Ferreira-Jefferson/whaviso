// Quem não é operador e abre /plataforma à mão vê "Sem permissão", não um redirecionamento mudo.
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { RequireOperador } from './guards'
import { criarQueryClient } from './query_client'

describe('RequireOperador', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('gerente em /plataforma vê Sem permissão e não o console (marcos-r8v-17)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { code: 'forbidden', message: 'Sem permissão' } }), { status: 403 })))
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/plataforma']}>
            <Routes>
              <Route path="/plataforma" element={<RequireOperador><p>CONSOLE</p></RequireOperador>} />
              <Route path="/pedidos" element={<p>PEDIDOS</p>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Sem permissão', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText('CONSOLE')).toBeNull()
    expect(screen.queryByText('PEDIDOS')).toBeNull()
    // A dona da loja não é mandada a pedir a ela mesma (cida-r10-p3-plataforma-dona, marcos-r9-002).
    expect(screen.getByText(/equipe da plataforma Whaviso/)).toBeTruthy()
    expect(screen.queryByText(/Peça ao dono/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Ir para o painel da loja' })).toBeTruthy()
  })
})
