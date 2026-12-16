// Quem teve a loja e perdeu o acesso vê o aviso de remoção; quem nunca teve loja vê o cadastro.
import { cleanup, render, screen } from '@testing-library/react'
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

function montar() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) return new Response('[]', { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
  const router = createMemoryRouter([{ element: <AppShell />, children: [{ path: 'pedidos', element: <p>Tela</p> }] }], {
    initialEntries: ['/pedidos'],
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

describe('conta sem loja no painel', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('com loja salva e lista vazia: avisa que o acesso foi removido (marcos-r8v-18)', async () => {
    localStorage.setItem('whaviso:loja-ativa:user-1', '11111111-1111-4111-8111-111111111111')
    montar()
    expect(await screen.findByText('Você não tem mais acesso a esta loja', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText('Nenhuma loja definida')).toBeNull()
  })

  it('sem loja salva: segue o cadastro da primeira loja', async () => {
    montar()
    expect(await screen.findByText('Nenhuma loja definida', {}, { timeout: 8000 })).toBeTruthy()
  })
})
