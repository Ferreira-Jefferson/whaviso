// Equipe: ninguém tira o próprio acesso; a gerente vê "Tirar acesso" só nos outros.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: '44444444-4444-4444-8444-444444444444' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { TenantProvider } from '@/shared/tenant'
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import Equipe from './Equipe'

const L1 = '11111111-1111-4111-8111-111111111111'
const EU = '44444444-4444-4444-8444-444444444444'
const OUTRA = '55555555-5555-4555-8555-555555555555'

function membro(id: string, userId: string, email: string, papel: string) {
  return {
    id, user_id: userId, loja_id: L1, papel, ativo: true, email, criado_em: '2026-01-01T00:00:00.000Z',
  }
}

describe('Equipe: Tirar acesso', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/v1/lojas')) {
          return new Response(JSON.stringify([{ id: L1, nome: 'Kenji Sushi Bar', logo_url: null, cores: null, papel: 'gerente' }]), { status: 200 })
        }
        if (url.endsWith('/v1/conta/membros')) {
          return new Response(
            JSON.stringify({
              membros: [
                membro('66666666-6666-4666-8666-666666666666', EU, 'larissa@x.lab', 'gerente'),
                membro('77777777-7777-4777-8777-777777777777', OUTRA, 'bruno@x.lab', 'atendente'),
              ],
            }),
            { status: 200 },
          )
        }
        if (url.endsWith('/v1/conta/convites')) return new Response(JSON.stringify({ convites: [] }), { status: 200 })
        return new Response('{}', { status: 404 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('não oferece Tirar acesso na própria linha', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <ToastProvider>
              <MemoryRouter>
                <Equipe />
              </MemoryRouter>
            </ToastProvider>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('bruno@x.lab', {}, { timeout: 8000 })
    expect(screen.getByText('larissa@x.lab')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Tirar acesso' })).toHaveLength(1)
    // A faixa vale para qualquer cargo convidado (não fala só de gerente).
    expect(screen.getByText(/Gerente, atendente e financeiro entram só nas lojas que você liberar/)).toBeTruthy()
  })
})

describe('Equipe: convite pendente', () => {
  const chamadas: string[] = []
  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => {
    localStorage.clear()
    chamadas.length = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        chamadas.push(`${init?.method ?? 'GET'} ${url.replace(/^.*\/v1/, '')}`)
        if (url.endsWith('/v1/lojas')) {
          return new Response(JSON.stringify([{ id: L1, nome: 'Marmitaria da Cida', logo_url: null, cores: null, papel: 'dono' }]), { status: 200 })
        }
        if (url.endsWith('/v1/conta/membros')) return new Response(JSON.stringify({ membros: [] }), { status: 200 })
        if (url.endsWith('/v1/conta/convites') && init?.method === 'POST') {
          return new Response(
            JSON.stringify({ id: '99999999-9999-4999-8999-999999999999', loja_id: L1, email: 'ana@x.lab', papel: 'atendente', expira_em: '2026-12-22T00:00:00.000Z', criado_em: '2026-12-15T00:00:00.000Z', link: 'https://app.x.lab/convite?t=NOVO' }),
            { status: 201 },
          )
        }
        if (url.endsWith('/v1/conta/convites')) {
          return new Response(
            JSON.stringify({ convites: [{ id: '88888888-8888-4888-8888-888888888888', loja_id: L1, email: 'ana@x.lab', papel: 'atendente', expira_em: '2026-12-22T00:00:00.000Z', criado_em: '2026-12-15T00:00:00.000Z' }] }),
            { status: 200 },
          )
        }
        if (url.endsWith('/revogar')) return new Response(null, { status: 204 })
        return new Response('{}', { status: 404 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o dono gera um novo link: cria outro (a api troca o antigo) e mostra o link para copiar', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <ToastProvider>
              <MemoryRouter>
                <Equipe />
              </MemoryRouter>
            </ToastProvider>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('ana@x.lab', {}, { timeout: 8000 })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar novo link' }))
    await screen.findByText('Novo link do convite', {}, { timeout: 8000 })
    expect(screen.getByText(/O link antigo parou de funcionar/)).toBeTruthy()
    // Revogar antes tirava a liberacao de login do e-mail e a criacao dava acesso_revogado (cida-r5-003).
    expect(chamadas.some((c) => c.endsWith('/revogar'))).toBe(false)
    expect(chamadas).toContain('POST /conta/convites')
  })
})

describe('Equipe: convite aceito em outra sessão', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o convite pendente some da tela da dona ao voltar para a aba, sem recarregar', async () => {
    let aceito = false
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/v1/lojas')) {
          return new Response(JSON.stringify([{ id: L1, nome: 'Marmitaria da Cida', logo_url: null, cores: null, papel: 'dono' }]), { status: 200 })
        }
        if (url.endsWith('/v1/conta/membros')) return new Response(JSON.stringify({ membros: [] }), { status: 200 })
        if (url.endsWith('/v1/conta/convites')) {
          const convites = aceito
            ? []
            : [{ id: '88888888-8888-4888-8888-888888888888', loja_id: L1, email: 'lu@x.lab', papel: 'gerente', expira_em: '2026-12-22T00:00:00.000Z', criado_em: '2026-12-15T00:00:00.000Z' }]
          return new Response(JSON.stringify({ convites }), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      }),
    )
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <ToastProvider>
              <MemoryRouter>
                <Equipe />
              </MemoryRouter>
            </ToastProvider>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('lu@x.lab', {}, { timeout: 15000 })
    aceito = true
    // O TanStack Query v5 relê na volta da aba pelo visibilitychange, não pelo focus.
    window.dispatchEvent(new Event('visibilitychange'))
    await waitFor(() => expect(screen.queryByText('lu@x.lab')).toBeNull(), { timeout: 15000 })
  })
})
