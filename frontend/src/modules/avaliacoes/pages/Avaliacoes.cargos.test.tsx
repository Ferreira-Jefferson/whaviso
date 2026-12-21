// Tema 5: cada cargo da loja vê e usa a tela de Avaliações só se a grade dele tem `avaliacoes:ver`.
// Sem a chave, a rota mostra "Sem permissão" e a tela nem consulta a api (que negaria com 403).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
import { PADRAO_DA_LOJA, PERMISSAO_DO_ENDPOINT } from '@/shared/permissoes'
import { RotaGuardada } from '@/app/RotaGuardada'
import { criarQueryClient } from '@/app/query_client'
import { ROTAS } from '@/app/rotas'
import Avaliacoes from './Avaliacoes'

const L1 = '11111111-1111-4111-8111-111111111111'
const CARGOS = Object.keys(PADRAO_DA_LOJA) as Array<keyof typeof PADRAO_DA_LOJA>
const rota = ROTAS.find((r) => r.caminho === 'avaliacoes')!
const RESUMO = { media: 5, total: 1, distribuicao: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 1 } }
const LISTA = {
  itens: [{
      id: '22222222-2222-4222-8222-222222222222',
      pedido_id: '33333333-3333-4333-8333-333333333333',
      pedido_codigo: '12',
      cliente_id: '44444444-4444-4444-8444-444444444444',
      cliente_nome: 'Ana',
      nota: 5,
      comentario: 'Muito bom',
      criado_em: '2026-12-20T15:00:00Z',
    }],
  proximoCursor: null,
}

function montar(papel: string, grade: readonly string[]) {
  const urls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      urls.push(url)
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) {
        return new Response(JSON.stringify([{ id: L1, nome: 'Loja', logo_url: null, cores: null, papel }]), { status: 200 })
      }
      if (url.includes('/v1/acessos/minhas')) return new Response(JSON.stringify({ por_loja: { [L1]: grade } }), { status: 200 })
      if (url.includes('/v1/avaliacoes/resumo')) return new Response(JSON.stringify(RESUMO), { status: 200 })
      if (url.includes('/v1/avaliacoes')) return new Response(JSON.stringify(LISTA), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <RealtimeProvider urlBase="http://api.test">
            <MemoryRouter initialEntries={['/avaliacoes']}>
              <Routes>
                <Route path="/avaliacoes" element={<RotaGuardada rota={rota}><Avaliacoes /></RotaGuardada>} />
              </Routes>
            </MemoryRouter>
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
  return urls
}

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe.each(CARGOS)('Avaliações para o cargo %s', (cargo) => {
  const grade = PADRAO_DA_LOJA[cargo] as readonly string[]
  const pode = grade.includes(PERMISSAO_DO_ENDPOINT['GET /avaliacoes'])

  if (pode) {
    it('vê a lista e usa o filtro por nota', async () => {
      const urls = montar(cargo, grade)
      await screen.findByText('Muito bom')
      fireEvent.click(screen.getByRole('radio', { name: '5 ★' }))
      await waitFor(() => expect(urls.some((u) => u.includes('/v1/avaliacoes') && u.includes('nota=5'))).toBe(true))
      expect(screen.queryByText('Sem permissão')).toBeNull()
    })
  } else {
    it('vê "Sem permissão" e a tela não consulta a api', async () => {
      const urls = montar(cargo, grade)
      await screen.findByText('Sem permissão')
      expect(screen.queryByText('Muito bom')).toBeNull()
      expect(screen.queryByRole('radio', { name: '5 ★' })).toBeNull()
      expect(urls.some((u) => u.includes('/v1/avaliacoes'))).toBe(false)
    })
  }
})
