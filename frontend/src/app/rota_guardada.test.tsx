// A rota digitada à mão segue o mesmo mapa de permissão do menu: sem permissão, "Sem permissão".
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'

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
import { RotaGuardada } from './RotaGuardada'
import { ROTAS } from './rotas'
import { criarQueryClient } from './query_client'

const L1 = '11111111-1111-4111-8111-111111111111'

function montar(papel: string, grade: string[], caminho: string, semLoja = false, operador = false) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) {
        if (semLoja) return new Response('[]', { status: 200 })
        return new Response(JSON.stringify([{ id: L1, nome: 'Loja', logo_url: null, cores: null, papel }]), { status: 200 })
      }
      if (url.endsWith('/plataforma-painel/eu')) return new Response(JSON.stringify({ operador }), { status: operador ? 200 : 403 })
      if (url.includes('/v1/acessos/minhas')) return new Response(JSON.stringify({ por_loja: { [L1]: grade } }), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
  const rota = ROTAS.find((r) => r.caminho === caminho)!
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <RealtimeProvider urlBase="http://api.test">
            <MemoryRouter initialEntries={['/x']}>
              <Routes>
                <Route path="/x" element={<RotaGuardada rota={rota}><p>Conteúdo da tela</p></RotaGuardada>} />
                <Route path="/lojas" element={<p>Cadastro da loja</p>} />
                <Route path="/plataforma" element={<p>Console da operadora</p>} />
              </Routes>
            </MemoryRouter>
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('RotaGuardada', () => {
  afterEach(() => {
    cleanup()
    sessionStorage.clear()
    vi.unstubAllGlobals()
  })

  it('atendente em /equipe vê Sem permissão, sem o conteúdo da tela', async () => {
    montar('atendente', ['pedidos:ver'], 'equipe')
    expect(await screen.findByText('Sem permissão', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText('Conteúdo da tela')).toBeNull()
  })

  it('financeiro em /equipe vê só Sem permissão, sem Convidar nem avisos soltos (tania-r8v-29, marcos-r8v-19)', async () => {
    montar('financeiro', ['caixa:ver', 'relatorios:ver', 'contas_pagar:ver'], 'equipe')
    expect(await screen.findByText('Sem permissão', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText('Convidar')).toBeNull()
    expect(screen.queryByText('Conteúdo da tela')).toBeNull()
  })

  it('atendente em Estoque (sem insumos) vê Sem permissão', async () => {
    montar('atendente', ['pedidos:ver', 'estoque_itens:ver'], 'estoque')
    expect(await screen.findByText('Sem permissão', {}, { timeout: 8000 })).toBeTruthy()
  })

  it('conta sem loja abre /lojas direto, sem spinner (patricia-r9-001)', async () => {
    montar('dono', [], 'lojas', true)
    expect(await screen.findByText('Conteúdo da tela', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('conta sem loja em /equipe volta para /lojas, sem spinner', async () => {
    montar('dono', [], 'equipe', true)
    expect(await screen.findByText('Cadastro da loja', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText('Conteúdo da tela')).toBeNull()
  })

  it('operadora sem loja em /equipe vai para o console, não para /lojas (helena-r9-001)', async () => {
    montar('dono', [], 'equipe', true, true)
    expect(await screen.findByText('Console da operadora', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText('Cadastro da loja')).toBeNull()
  })

  it('gerente com a permissão abre a tela', async () => {
    montar('gerente', ['pessoas:gerir'], 'equipe')
    expect(await screen.findByText('Conteúdo da tela', {}, { timeout: 8000 })).toBeTruthy()
  })
})
