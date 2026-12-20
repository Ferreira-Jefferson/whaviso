// joana-r8v-24: a atendente (zonas_entrega:ver, sem lojas:gerir) tem "Ver zonas e taxas" no cartão e não tem Editar.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { TenantProvider } from '@/shared/tenant'
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import Lojas from './Lojas'

const L_ATENDENTE = '33333333-3333-4333-8333-333333333333'
const L_SEM_ZONAS = '44444444-4444-4444-8444-444444444444'

function loja(id: string, nome: string, papel: string) {
  return {
    id, nome, sigla: 'LJ', logo_url: null, cores: { primaria: '#b4532a' }, endereco: null, ativo: true, pausada: false,
    pausada_motivo: null, pausada_ate: null, atende_salao: true, capacidade_por_janela: null, capacidade_janela_minutos: 60, papel,
    aberta_agora: true, numeros_whatsapp: { total: 0, conectados: 0 },
    criado_em: '2026-01-01T00:00:00.000Z', atualizado_em: '2026-01-01T00:00:00.000Z',
  }
}
const LOJAS = [loja(L_ATENDENTE, 'Loja Atendente', 'atendente'), loja(L_SEM_ZONAS, 'Loja Sem Zonas', 'atendente')]

describe('Lojas: visão de leitura das zonas', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/v1/acessos/minhas')) {
          return new Response(
            JSON.stringify({ por_loja: { [L_ATENDENTE]: ['pedidos:gerir', 'zonas_entrega:ver'], [L_SEM_ZONAS]: ['pedidos:gerir'] } }),
            { status: 200 },
          )
        }
        if (url.includes('incluir_inativas')) return new Response(JSON.stringify({ itens: LOJAS }), { status: 200 })
        if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify(LOJAS), { status: 200 })
        return new Response('{}', { status: 404 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('só a loja com zonas_entrega:ver mostra "Ver zonas e taxas", e nenhuma mostra Editar', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <ToastProvider>
              <MemoryRouter>
                <Lojas />
              </MemoryRouter>
            </ToastProvider>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('Loja Sem Zonas')
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Ver zonas e taxas/ })).toHaveLength(1))
    expect(screen.queryByRole('button', { name: /^Editar$/ })).toBeNull()
    const card = (nome: string) => screen.getByText(nome).closest('li') as HTMLElement
    expect(card('Loja Atendente').textContent).toContain('Ver zonas e taxas')
    expect(card('Loja Sem Zonas').textContent).not.toContain('Ver zonas e taxas')
  })
})
