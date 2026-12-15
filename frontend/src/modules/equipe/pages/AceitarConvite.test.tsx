// Aceite do convite: leva ao painel com a loja do convite ativa; convite já usado pela mesma pessoa
// não mostra erro; convite de outra pessoa diz o que fazer.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { lerLojaSalva } from '@/shared/tenant/armazenamento'
import { criarQueryClient } from '@/app/query_client'
import AceitarConvite from './AceitarConvite'

const LOJA = '11111111-1111-4111-8111-111111111111'
const CONTA = '22222222-2222-4222-8222-222222222222'
const MEMBRO = '33333333-3333-4333-8333-333333333333'

const substituir = vi.fn()

function montar(resposta: Response) {
  vi.stubGlobal('fetch', vi.fn(async () => resposta))
  render(
    <StrictMode>
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/convite/tok']}>
            <Routes>
              <Route path="/convite/:token" element={<AceitarConvite />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}

describe('AceitarConvite', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    substituir.mockReset()
    vi.stubGlobal('location', { ...window.location, replace: substituir })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('aceita, ativa a loja do convite e abre o painel (mesmo com StrictMode)', async () => {
    montar(new Response(JSON.stringify({ membro_id: MEMBRO, conta_id: CONTA, loja_id: LOJA, papel: 'gerente' }), { status: 200 }))
    await waitFor(() => expect(substituir).toHaveBeenCalledWith('/'))
    expect(lerLojaSalva('user-1')).toBe(LOJA)
  })

  it('já tem acesso (ja_membro): vai ao painel sem erro', async () => {
    montar(new Response(JSON.stringify({ error: { code: 'ja_membro', message: 'x' } }), { status: 409 }))
    await waitFor(() => expect(substituir).toHaveBeenCalledWith('/'))
    expect(screen.queryByText(/Não foi possível/)).toBeNull()
  })

  it('convite usado por outra pessoa: diz para pedir um novo', async () => {
    montar(new Response(JSON.stringify({ error: { code: 'convite_ja_aceito', message: 'x' } }), { status: 409 }))
    expect(await screen.findByText('Este convite já foi usado. Peça um novo ao dono.')).toBeTruthy()
    expect(substituir).not.toHaveBeenCalled()
  })
})
