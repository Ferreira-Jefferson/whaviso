// O acesso acompanha o servidor sem F5: grade nova no 1º clique (marcos-r15-003) e acesso removido
// com a api respondendo 200 de grade vazia, sem 403 (marcos-r15-001).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// MemoryRouter (não data router): o jsdom quebra o navigate() do data router com AbortSignal.
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router'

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
import { criarQueryClient } from './query_client'

const L1 = '11111111-1111-4111-8111-111111111111'
const ATENDENTE = ['pedidos:ver', 'pedidos:gerir', 'clientes:ver']
const GERENTE = [...ATENDENTE, 'fidelidade:ver']

const estado = { grade: ATENDENTE as string[], removido: false }

function montar() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) {
        const lista = estado.removido ? [] : [{ id: L1, nome: 'Fornada Doceria', logo_url: null, cores: null, papel: 'gerente' }]
        return new Response(JSON.stringify(lista), { status: 200 })
      }
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(JSON.stringify({ por_loja: estado.removido ? {} : { [L1]: estado.grade } }), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    }),
  )
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <RealtimeProvider urlBase="http://api.test">
            <MemoryRouter initialEntries={['/pedidos']}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route
                    element={
                      <>
                        <Link to="/pedidos">ir-pedidos</Link>
                        <Link to="/clientes">ir-clientes</Link>
                        <Outlet />
                      </>
                    }
                  >
                    <Route path="pedidos" element={<p>Tela pedidos</p>} />
                    <Route path="clientes" element={<p>Tela clientes</p>} />
                  </Route>
                </Route>
              </Routes>
            </MemoryRouter>
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('acesso em dia sem F5', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('whaviso:nav-grupos', JSON.stringify({ operacao: true, cardapio: true, clientes: true, analise: true, financeiro: true, config: true }))
    localStorage.setItem('whaviso:loja-ativa:user-1', L1)
    estado.grade = ATENDENTE
    estado.removido = false
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('cargo devolvido: o 1º clique, numa rota que responde 200, já atualiza o menu (marcos-r15-003)', async () => {
    montar()
    await screen.findByText('Tela pedidos', {}, { timeout: 30000 })
    await waitFor(() => expect(screen.queryAllByText('Clientes fiéis').length).toBe(0), { timeout: 30000 })
    estado.grade = GERENTE
    fireEvent.click(screen.getByText('ir-clientes'))
    await waitFor(() => expect(screen.queryAllByText('Clientes fiéis').length).toBeGreaterThan(0), { timeout: 30000 })
  })

  it('acesso removido (grade vazia, sem 403): mostra o aviso de remoção na próxima ação (marcos-r15-001)', async () => {
    montar()
    await screen.findByText('Tela pedidos', {}, { timeout: 30000 })
    estado.removido = true
    fireEvent.click(screen.getByText('ir-clientes'))
    expect(await screen.findByText('Você não tem mais acesso a esta loja', {}, { timeout: 30000 })).toBeTruthy()
    expect(screen.queryByText('Sem permissão')).toBeNull()
  })
})
