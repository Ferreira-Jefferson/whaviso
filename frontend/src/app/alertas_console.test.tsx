// Faixa de alertas no topo do console: mostra o total e um link por cartão do painel, só para quem
// tem painel:ver, e some quando não há alerta.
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
import { OperadorShell } from './layouts/OperadorShell'
import { criarQueryClient } from './query_client'

describe('alertas no topo do console', () => {
  let permissoes: string[] = []
  let alertas: { chave: string; titulo: string; quantidade: number }[] = []
  let chamouSaude = false

  beforeEach(() => {
    localStorage.clear()
    chamouSaude = false
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/plataforma-painel/eu')) {
          return new Response(JSON.stringify({ operador: true, papel: 'x', permissoes }), { status: 200 })
        }
        if (url.endsWith('/plataforma-painel/saude')) {
          chamouSaude = true
          return new Response(JSON.stringify({ alertas }), { status: 200 })
        }
        return new Response('{}', { status: 200 })
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function montar() {
    const router = createMemoryRouter([{ element: <OperadorShell />, children: [{ path: 'plataforma/painel', element: <p>Painel</p> }] }], {
      initialEntries: ['/plataforma/painel'],
    })
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>,
    )
  }

  it('mostra o total e um link por cartão do painel', async () => {
    permissoes = ['painel:ver']
    alertas = [
      { chave: 'inadimplentes', titulo: 'Contas inadimplentes', quantidade: 2 },
      { chave: 'lojas_paradas', titulo: 'Lojas paradas', quantidade: 3 },
    ]
    montar()
    expect(await screen.findByText('5 problemas na plataforma')).toBeTruthy()
    const link = screen.getByRole('link', { name: /Contas inadimplentes/ })
    expect(link.getAttribute('href')).toBe('/plataforma/painel#alerta-inadimplentes')
    expect(screen.getByRole('link', { name: /Lojas paradas/ }).getAttribute('href')).toBe('/plataforma/painel#alerta-lojas_paradas')
  })

  it('não mostra faixa quando não há alerta', async () => {
    permissoes = ['painel:ver']
    alertas = []
    montar()
    await vi.waitFor(() => expect(chamouSaude).toBe(true))
    expect(screen.queryByLabelText('Alertas da plataforma')).toBeNull()
  })

  it('quem não tem painel:ver nem consulta os alertas', async () => {
    permissoes = ['usuarios_plataforma:ver']
    alertas = [{ chave: 'inadimplentes', titulo: 'Contas inadimplentes', quantidade: 1 }]
    montar()
    await screen.findByText('Painel', { selector: 'p' })
    await new Promise((r) => setTimeout(r, 100))
    expect(chamouSaude).toBe(false)
    expect(screen.queryByLabelText('Alertas da plataforma')).toBeNull()
  })
})
