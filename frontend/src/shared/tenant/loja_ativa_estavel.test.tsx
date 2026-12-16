// A loja ativa escolhida por padrão fica salva: uma loja nova que passa a vir primeiro na lista não
// troca a loja do dono sozinha (patricia-r7v-17).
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
import { TenantProvider, useTenant } from '.'

function loja(id: string, nome: string) {
  return {
    id, nome, logo_url: null, cores: { primaria: '#b4532a' }, endereco: null, ativo: true, pausada: false,
    pausada_motivo: null, pausada_ate: null, capacidade_por_janela: null, capacidade_janela_minutos: 60,
    papel: 'dono', aberta_agora: true, numeros_whatsapp: { total: 0, conectados: 0 },
    criado_em: '2026-01-01T00:00:00.000Z', atualizado_em: '2026-01-01T00:00:00.000Z',
  }
}

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'

function Ativa() {
  const { lojaAtiva } = useTenant()
  return <h1>{lojaAtiva?.nome ?? 'nenhuma'}</h1>
}

function montar(lojas: ReturnType<typeof loja>[]) {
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
          <Ativa />
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('loja ativa estável', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('a loja ativa por padrão fica salva e sobrevive a uma loja nova no topo da lista', async () => {
    montar([loja(A, 'Fornada T17'), loja(B, 'Outra')])
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('Fornada T17'), { timeout: 15000 })
    await waitFor(() => expect(localStorage.getItem('whaviso:loja-ativa:user-1')).toBe(A))
    cleanup()
    montar([loja(C, 'Loja criada depois'), loja(A, 'Fornada T17'), loja(B, 'Outra')])
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('Fornada T17'), { timeout: 15000 })
  })
})
