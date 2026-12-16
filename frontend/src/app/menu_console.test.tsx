// Menu do console por cargo: cada cargo vê só o que a grade do console abre. O convidado vê
// painel e usuários, não cobrança, planos nem suporte (helena-l8-convidado-faturas).
import { cleanup, render, screen, within } from '@testing-library/react'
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

const CONVIDADO = ['painel:ver', 'usuarios_plataforma:ver']
const FINANCEIRO = [...CONVIDADO, 'cobranca:ver', 'cobranca:gerir', 'planos:gerir', 'custos_plataforma:ver']
const SUPORTE = [...CONVIDADO, 'cobranca:ver', 'suporte_plataforma:ver']
const ADMIN = [...FINANCEIRO, 'funil:ver', 'acessos:gerir', 'acessos_login:gerir', 'lgpd:anonimizar', 'evals:ver', 'chaves_api:gerir', 'numeros_plataforma:ver', 'suporte_plataforma:ver']

describe('menu do console por cargo', () => {
  let permissoes: string[] = []

  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/plataforma-painel/eu')) {
          return new Response(JSON.stringify({ operador: true, papel: 'x', permissoes }), { status: 200 })
        }
        return new Response(JSON.stringify({ estado: 'nao_cadastrado' }), { status: 200 })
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

  async function itensDoMenu(): Promise<string[]> {
    const nav = (await screen.findAllByRole('navigation', { name: 'Console do operador' }))[0]!
    return within(nav)
      .getAllByRole('link')
      .map((l) => l.textContent ?? '')
  }

  it('o convidado vê painel e usuários, não cobrança, planos, suporte nem acessos', async () => {
    permissoes = CONVIDADO
    montar()
    await screen.findByText('Painel', { selector: 'p' })
    await vi.waitFor(async () => expect(await itensDoMenu()).toEqual(['Painel', 'Usuários']))
  })

  it('o suporte com cobrança:ver vê cobrança, mas não planos nem logins (helena-r8v-38)', async () => {
    permissoes = SUPORTE
    montar()
    await vi.waitFor(async () => expect(await itensDoMenu()).toEqual(['Painel', 'Usuários', 'Suporte', 'Cobrança']))
  })

  it('o financeiro vê também cobrança e planos, mas não logins, acessos nem configurações (helena-r8v-43)', async () => {
    permissoes = FINANCEIRO
    montar()
    await vi.waitFor(async () => expect(await itensDoMenu()).toEqual(['Painel', 'Usuários', 'Cobrança', 'Planos']))
  })

  it('o admin vê o menu inteiro', async () => {
    permissoes = ADMIN
    montar()
    await vi.waitFor(async () => {
      const itens = await itensDoMenu()
      for (const nome of ['Cobrança', 'Planos', 'Funil', 'Acessos', 'Logins', 'LGPD', 'Evals', 'Configurações', 'Números', 'Suporte']) {
        expect(itens, nome).toContain(nome)
      }
    })
  })
})
