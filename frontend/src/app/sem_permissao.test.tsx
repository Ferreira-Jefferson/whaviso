// A tela "Sem permissão" diz o destino real do botão e não manda ninguém pedir a ela mesma
// (tania-r9-p3-ir-pedidos, marcos-r9-002).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
import { SemPermissao } from './SemPermissao'
import { ROTAS } from './rotas'
import { criarQueryClient } from './query_client'

const L1 = '11111111-1111-4111-8111-111111111111'

function montar(papel: string, grade: string[], caminho: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) {
        return new Response(JSON.stringify([{ id: L1, nome: 'Loja', logo_url: null, cores: null, papel }]), { status: 200 })
      }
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
                <Route path="/caixa" element={<p>Rota /caixa</p>} />
                <Route path="/x" element={<RotaGuardada rota={rota}><p>Conteúdo da tela</p></RotaGuardada>} />
              </Routes>
            </MemoryRouter>
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('SemPermissao', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('financeiro: o botão leva à primeira tela que o cargo abre (Caixa), não a Pedidos', async () => {
    montar('financeiro', ['caixa:ver', 'relatorios:ver', 'contas_pagar:ver'], 'equipe')
    const botao = await screen.findByRole('button', { name: 'Ir para Caixa' }, { timeout: 8000 })
    expect(botao.closest('a')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Ir para Caixa' })).toBeNull()
    fireEvent.click(botao)
    expect(await screen.findByText('Rota /caixa')).toBeTruthy()
    expect(screen.queryByText('Ir para Pedidos')).toBeNull()
  })

  it('gerente não é mandado a pedir ao gerente', async () => {
    montar('gerente', ['pedidos:ver'], 'equipe')
    expect(await screen.findByText(/Peça ao dono da loja\./, {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.queryByText(/ou ao gerente/)).toBeNull()
  })

  it('atendente pode pedir ao dono ou ao gerente', async () => {
    montar('atendente', ['pedidos:ver'], 'equipe')
    expect(await screen.findByText(/Peça ao dono ou ao gerente da loja\./, {}, { timeout: 8000 })).toBeTruthy()
  })

  it('sem destino conhecido (console), o botão volta ao painel', () => {
    render(
      <MemoryRouter>
        <SemPermissao />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Ir para o painel' }).closest('a')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('área do console: diz que é da equipe da plataforma e leva ao painel da loja', () => {
    render(
      <MemoryRouter>
        <SemPermissao area="console" />
      </MemoryRouter>,
    )
    expect(screen.getByText(/equipe da plataforma Whaviso \(console\)/)).toBeTruthy()
    expect(screen.queryByText(/Peça ao dono/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Ir para o painel da loja' }).closest('a')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
