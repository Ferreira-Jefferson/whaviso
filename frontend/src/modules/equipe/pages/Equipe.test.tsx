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

function membro(id: string, userId: string, email: string, papel: string, nome: string | null = null) {
  return {
    id, user_id: userId, loja_id: L1, papel, ativo: true, email, nome, criado_em: '2026-01-01T00:00:00.000Z',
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
                membro('77777777-7777-4777-8777-777777777777', OUTRA, 'bruno@x.lab', 'atendente', 'Bruno Alves'),
                membro('88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999', 'dona@x.lab', 'dono'),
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
    await screen.findByText('Bruno Alves', {}, { timeout: 8000 })
    expect(screen.getByText('bruno@x.lab')).toBeTruthy()
    expect(screen.getByText('larissa@x.lab')).toBeTruthy()
    expect(screen.getByText('larissa@x.lab')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Tirar acesso' })).toHaveLength(1)
    // marcos-r10-p3-acesso-sem-dono: o dono aparece na lista, sem botão para tirar o acesso dele.
    const linhaDono = screen.getByText('dona@x.lab').closest('li')!
    expect(linhaDono.textContent).toContain('Dono')
    expect(linhaDono.querySelector('button')).toBeNull()
    // A faixa vale para qualquer cargo convidado (não fala só de gerente).
    expect(screen.getByText(/Gerente, atendente e financeiro entram só nas lojas que você liberar/)).toBeTruthy()
    // marcos-r7v-18: o gerente só convida atendente e financeiro, e o subtítulo não promete gerente.
    expect(screen.getByText(/Convide atendentes e o financeiro/)).toBeTruthy()
    expect(screen.queryByText(/Convide gerentes/)).toBeNull()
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

describe('Equipe: convite para 2 lojas (tania-r7v-22)', () => {
  const L2 = '22222222-2222-4222-8222-222222222222'
  const chamadas: string[] = []
  beforeEach(() => {
    localStorage.clear()
    chamadas.length = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        chamadas.push(`${init?.method ?? 'GET'} ${url.replace(/^.*\/v1/, '')}`)
        if (url.endsWith('/v1/lojas')) {
          return new Response(JSON.stringify([
            { id: L1, nome: 'Sushi', logo_url: null, cores: null, papel: 'dono' },
            { id: L2, nome: 'Vó Lurdes', logo_url: null, cores: null, papel: 'dono' },
          ]), { status: 200 })
        }
        if (url.endsWith('/v1/conta/membros')) return new Response(JSON.stringify({ membros: [] }), { status: 200 })
        if (url.endsWith('/v1/conta/convites')) {
          const c = (id: string, loja: string) => ({ id, loja_id: loja, email: 'tania@x.lab', papel: 'financeiro', expira_em: '2026-12-22T00:00:00.000Z', criado_em: '2026-12-15T00:00:00.000Z' })
          return new Response(JSON.stringify({ convites: [c('a1111111-1111-4111-8111-111111111111', L1), c('b2222222-2222-4222-8222-222222222222', L2)] }), { status: 200 })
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

  it('mostra 1 linha com as 2 lojas e cancela os 2 convites de uma vez', async () => {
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
    await screen.findByText('tania@x.lab', {}, { timeout: 8000 })
    expect(screen.getAllByText('tania@x.lab')).toHaveLength(1)
    expect(await screen.findByText(/Financeiro em Sushi e Vó Lurdes/, {}, { timeout: 8000 })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar convite' }))
    // O diálogo de confirmação repete o nome do botão: o último é o de confirmar.
    const botoes = await screen.findAllByRole('button', { name: 'Cancelar convite' })
    fireEvent.click(botoes[botoes.length - 1]!)
    await waitFor(() => expect(chamadas.filter((c) => c.endsWith('/revogar'))).toHaveLength(2), { timeout: 8000 })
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

describe('Equipe: gerente e convites pendentes (marcos-r14 P3)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/v1/lojas')) {
          return new Response(JSON.stringify([{ id: L1, nome: 'Fornada', logo_url: null, cores: null, papel: 'gerente' }]), { status: 200 })
        }
        if (url.endsWith('/v1/conta/membros')) return new Response(JSON.stringify({ membros: [] }), { status: 200 })
        if (url.endsWith('/v1/conta/convites')) {
          const base = { loja_id: L1, expira_em: '2026-12-22T00:00:00.000Z', criado_em: '2026-12-15T00:00:00.000Z' }
          return new Response(
            JSON.stringify({
              convites: [
                { id: '88888888-8888-4888-8888-888888888881', email: 'ana@x.lab', papel: 'atendente', ...base },
                { id: '88888888-8888-4888-8888-888888888882', email: 'gil@x.lab', papel: 'gerente', ...base },
              ],
            }),
            { status: 200 },
          )
        }
        return new Response('{}', { status: 404 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o gerente gera novo link do convite de atendente, mas não do de gerente (a api nega)', async () => {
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
    const linhaAna = screen.getByText('ana@x.lab').closest('li')!
    const linhaGil = screen.getByText('gil@x.lab').closest('li')!
    expect(linhaAna.textContent).toContain('Gerar novo link')
    expect(linhaGil.textContent).not.toContain('Gerar novo link')
    expect(linhaGil.textContent).toContain('Cancelar convite')
  })
})

describe('Equipe: trocar o cargo (marcos-r14-002)', () => {
  const patches: Array<{ url: string; corpo: unknown }> = []
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => {
    localStorage.clear()
    patches.length = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/v1/lojas')) {
          return new Response(JSON.stringify([{ id: L1, nome: 'Fornada', logo_url: null, cores: null, papel: 'dono' }]), { status: 200 })
        }
        if (init?.method === 'PATCH') {
          patches.push({ url: url.replace(/^.*\/v1/, ''), corpo: JSON.parse(String(init.body)) })
          return new Response(JSON.stringify(membro('77777777-7777-4777-8777-777777777777', OUTRA, 'bruno@x.lab', 'atendente')), { status: 200 })
        }
        if (url.endsWith('/v1/conta/membros')) {
          return new Response(
            JSON.stringify({ membros: [membro('77777777-7777-4777-8777-777777777777', OUTRA, 'bruno@x.lab', 'gerente')] }),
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

  it('o dono troca gerente por atendente na linha, confirma e a tela manda só o papel', async () => {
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
    fireEvent.change(await screen.findByLabelText('Cargo de bruno@x.lab em Fornada'), { target: { value: 'atendente' } })
    await screen.findByText('Trocar o cargo?')
    expect(patches).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Trocar cargo' }))
    await waitFor(() => expect(patches).toHaveLength(1))
    expect(patches[0]).toEqual({ url: '/conta/membros/77777777-7777-4777-8777-777777777777', corpo: { papel: 'atendente' } })
  })
})
