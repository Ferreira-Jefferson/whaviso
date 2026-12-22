// Regressão do primeiro acesso, sem loja: sem faixa "Offline", sem janela "Sair da conta?" escondida
// na árvore e sem chamada que gere 403 no console (cida-r1-p3-offline, patricia-r1-p3-03,
// cida-r1-p3-sair, kenji-r1-p3-01, cida-r1-p3-403painel, cida-r3-p3-403minhas).
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router'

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

describe('primeiro acesso, conta sem loja', () => {
  const urls: string[] = []

  beforeEach(() => {
    urls.length = 0
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(url)
        if (url.endsWith('/v1/lojas')) return new Response('[]', { status: 200 })
        if (url.endsWith('/plataforma-painel/eu')) return new Response(JSON.stringify({ operador: false }), { status: 200 })
        // Qualquer outra rota que o primeiro acesso chamasse devolveria 403 e sujaria o console.
        return new Response(JSON.stringify({ error: { code: 'FORBIDDEN', message: 'x' } }), { status: 403 })
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function montar() {
    const router = createMemoryRouter([{ element: <AppShell />, children: [{ path: 'lojas', element: <p>Criar loja</p> }] }], {
      initialEntries: ['/lojas'],
    })
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <RealtimeProvider urlBase="http://api.test">
              <RouterProvider router={router} />
            </RealtimeProvider>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
  }

  it('não mostra a faixa Offline, não esconde a janela Sair e não chama rota que dá 403', async () => {
    montar()
    await screen.findByText('Criar loja', {}, { timeout: 15000 })
    await waitFor(() => expect(urls.some((u) => u.endsWith('/v1/lojas'))).toBe(true))
    // dá tempo de qualquer sonda do shell disparar
    await new Promise((r) => setTimeout(r, 300))

    expect(screen.queryByText('Offline')).toBeNull()
    expect(screen.queryByRole('status', { name: '' })).toBeNull()

    // A folha "Mais" é um <dialog> nativo sempre presente: fechada e sem conteúdo. Nenhum outro existe.
    const janelas = [...document.querySelectorAll('dialog')].filter((d) => d.getAttribute('aria-label') !== 'Mais áreas' || d.open || d.childElementCount > 0)
    expect(janelas).toHaveLength(0)
    expect(document.querySelector('[aria-label="Sair da conta?"]')).toBeNull()

    expect(urls.filter((u) => u.includes('/acessos/minhas'))).toHaveLength(0)
    expect(urls.filter((u) => u.includes('/realtime/stream'))).toHaveLength(0)
  })
})
