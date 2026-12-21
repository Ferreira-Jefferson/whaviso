// O acesso acompanha o servidor sem F5: o evento `acesso.alterado` do SSE refaz a grade na hora
// (marcos-r15-003) e mostra o aviso de acesso removido (marcos-r15-001), sem reconsulta por rota.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// MemoryRouter (não data router): o jsdom quebra o navigate() do data router com AbortSignal.
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router'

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
import { AppShell } from './layouts/AppShell'
import { criarQueryClient } from './query_client'

const L1 = '11111111-1111-4111-8111-111111111111'
const ATENDENTE = ['pedidos:ver', 'pedidos:gerir', 'clientes:ver']
const GERENTE = [...ATENDENTE, 'fidelidade:ver']

const estado = { grade: ATENDENTE as string[], removido: false }
let enviarSse: (texto: string) => void = () => undefined
let consultasDaGrade = 0
let streamAberto = false

async function avisarAcessoAlterado() {
  await waitFor(() => expect(streamAberto).toBe(true), { timeout: 30000 })
  enviarSse(
    `id: ep-1\nevent: acesso.alterado\ndata: ${JSON.stringify({
      tipo: 'acesso.alterado',
      loja_id: L1,
      ocorrido_em: new Date().toISOString(),
      payload: { user_id: '22222222-2222-4222-8222-222222222222', loja_id: L1 },
    })}\n\n`,
  )
}

function montar() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) {
        const enc = new TextEncoder()
        const corpo = new ReadableStream<Uint8Array>({
          start(c) {
            streamAberto = true
            enviarSse = (t) => c.enqueue(enc.encode(t))
          },
        })
        return new Response(corpo, { status: 200 })
      }
      if (url.endsWith('/v1/lojas')) {
        const lista = estado.removido ? [] : [{ id: L1, nome: 'Fornada Doceria', logo_url: null, cores: null, papel: 'gerente' }]
        return new Response(JSON.stringify(lista), { status: 200 })
      }
      if (url.includes('/v1/acessos/minhas')) {
        consultasDaGrade += 1
        return new Response(JSON.stringify({ por_loja: estado.removido ? {} : { [L1]: estado.grade } }), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    }),
  )
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <RealtimeProvider urlBase="http://api.test">
            <MemoryRouter initialEntries={['/pedidos']}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route
                    element={
                      <>
                        <Link to="/pedidos">ir-pedidos</Link>
                        <Link to="/clientes">ir-clientes</Link>
                        <Outlet />
                      </>
                    }
                  >
                    <Route path="pedidos" element={<p>Tela pedidos</p>} />
                    <Route path="clientes" element={<p>Tela clientes</p>} />
                  </Route>
                </Route>
              </Routes>
            </MemoryRouter>
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('acesso em dia sem F5', { timeout: 60_000 }, () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('whaviso:nav-grupos', JSON.stringify({ operacao: true, cardapio: true, clientes: true, analise: true, financeiro: true, config: true }))
    localStorage.setItem('whaviso:loja-ativa:user-1', L1)
    estado.grade = ATENDENTE
    estado.removido = false
    consultasDaGrade = 0
    streamAberto = false
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('cargo devolvido: o evento acesso.alterado atualiza o menu na hora, sem trocar de rota (marcos-r15-003)', async () => {
    montar()
    await screen.findByText('Tela pedidos', {}, { timeout: 30000 })
    await waitFor(() => expect(screen.queryAllByText('Clientes fiéis').length).toBe(0), { timeout: 30000 })
    estado.grade = GERENTE
    await avisarAcessoAlterado()
    await waitFor(() => expect(screen.queryAllByText('Clientes fiéis').length).toBeGreaterThan(0), { timeout: 30000 })
  })

  it('trocar de rota não reconsulta a grade (só o evento reconsulta)', async () => {
    montar()
    await screen.findByText('Tela pedidos', {}, { timeout: 30000 })
    await waitFor(() => expect(consultasDaGrade).toBeGreaterThan(0), { timeout: 30000 })
    const antes = consultasDaGrade
    fireEvent.click(screen.getByText('ir-clientes'))
    await screen.findByText('Tela clientes', {}, { timeout: 30000 })
    fireEvent.click(screen.getByText('ir-pedidos'))
    await screen.findByText('Tela pedidos')
    expect(consultasDaGrade).toBe(antes)
  })

  it('acesso removido: o evento mostra o aviso de remoção (marcos-r15-001)', async () => {
    montar()
    await screen.findByText('Tela pedidos', {}, { timeout: 30000 })
    estado.removido = true
    await avisarAcessoAlterado()
    expect(await screen.findByText('Você não tem mais acesso a esta loja', {}, { timeout: 30000 })).toBeTruthy()
    expect(screen.queryByText('Sem permissão')).toBeNull()
  })
})
