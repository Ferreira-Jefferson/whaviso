// O título da tela diz de qual loja ela é, mas só quando a conta tem mais de uma.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { criarQueryClient } from '@/app/query_client'
import { TenantProvider, useTituloComLoja } from '.'

function loja(id: string, nome: string) {
  return {
    id, nome, logo_url: null, cores: { primaria: '#b4532a' }, endereco: null, ativo: true, pausada: false,
    pausada_motivo: null, pausada_ate: null, capacidade_por_janela: null, capacidade_janela_minutos: 60,
    papel: 'dono', aberta_agora: true, numeros_whatsapp: { total: 0, conectados: 0 },
    criado_em: '2026-01-01T00:00:00.000Z', atualizado_em: '2026-01-01T00:00:00.000Z',
  }
}

function Titulo({ mostrar }: { mostrar?: boolean }) {
  return <h1>{useTituloComLoja('Cardápio', mostrar)}</h1>
}

function montar(lojas: ReturnType<typeof loja>[], mostrar?: boolean) {
  localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (String(url).endsWith('/v1/lojas')) return new Response(JSON.stringify(lojas), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <Titulo mostrar={mostrar} />
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('useTituloComLoja', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('com duas lojas, o título leva o nome da loja ativa', async () => {
    montar([loja('11111111-1111-4111-8111-111111111111', 'Kenji Sushi Bar'), loja('22222222-2222-4222-8222-222222222222', 'Tempero')])
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('Cardápio · Kenji Sushi Bar'), { timeout: 15000 })
  })

  it('com uma loja só, o título fica puro', async () => {
    montar([loja('11111111-1111-4111-8111-111111111111', 'Kenji Sushi Bar')])
    await new Promise((r) => setTimeout(r, 200))
    expect(screen.getByRole('heading').textContent).toBe('Cardápio')
  })

  it('mostrar=false (todas as lojas) mantém o título puro', async () => {
    montar([loja('11111111-1111-4111-8111-111111111111', 'A'), loja('22222222-2222-4222-8222-222222222222', 'B')], false)
    await new Promise((r) => setTimeout(r, 200))
    expect(screen.getByRole('heading').textContent).toBe('Cardápio')
  })
})
