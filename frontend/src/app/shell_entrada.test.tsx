// O cargo sem Pedidos (financeiro) só é levado à 1ª tela dele na ENTRADA (login ou "/"). Quem abre
// /pedidos à mão fica na rota, onde a guarda mostra "Sem permissão" (tania-r10-p3-pedidos).
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { RealtimeProvider } from '@/shared/realtime'
import { TenantProvider } from '@/shared/tenant'
import { AppShell } from './layouts/AppShell'
import { ENTRADA_ESTADO } from './guards'
import { criarQueryClient } from './query_client'

const L1 = '11111111-1111-4111-8111-111111111111'
const GRADE = ['caixa:ver', 'relatorios:ver', 'contas_pagar:ver']

function Rota() {
  return <p data-testid="rota">{useLocation().pathname}</p>
}

function montar(entrada: object | undefined) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) {
        return new Response(JSON.stringify([{ id: L1, nome: 'Kenji Sushi Bar', logo_url: null, cores: null, papel: 'financeiro' }]), { status: 200 })
      }
      if (url.includes('/v1/acessos/minhas')) return new Response(JSON.stringify({ por_loja: { [L1]: GRADE } }), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <RealtimeProvider urlBase="http://api.test">
            <MemoryRouter initialEntries={[{ pathname: '/pedidos', state: entrada }]}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="pedidos" element={<Rota />} />
                  <Route path="caixa" element={<Rota />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('entrada do cargo sem Pedidos', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('abrir /pedidos à mão não redireciona ao Caixa', async () => {
    montar(undefined)
    await screen.findAllByText('Kenji Sushi Bar', {}, { timeout: 8000 })
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.getByTestId('rota').textContent).toBe('/pedidos')
  })

  it('a entrada (login ou "/") leva à 1ª tela do cargo', async () => {
    montar({ [ENTRADA_ESTADO]: true })
    await waitFor(() => expect(screen.getByTestId('rota').textContent).toBe('/caixa'), { timeout: 8000 })
  })
})
