// "Pedir acesso" no chamado (console): sem acesso ativo e sem pedido, a admin vê o botão. Com
// pedido pendente, vê o aviso de espera e não pede de novo. O consentimento é do dono.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { PainelChamado } from './PainelChamado'

const CHAMADO = '11111111-1111-4111-8111-111111111111'
const LOJA = '22222222-2222-4222-8222-222222222222'
const AGORA = '2026-12-21T12:00:00.000Z'

function ficha(acessoPedidoEm: string | null) {
  return {
    chamado: { id: CHAMADO, loja_id: LOJA, assunto: 'Ajuda', status: 'aberto', criado_em: AGORA, atualizado_em: AGORA },
    mensagens: [],
    acesso_pedido_em: acessoPedidoEm,
  }
}

function stubApi(pedidoInicial: string | null) {
  let pedido = pedidoInicial
  const chamadas: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET'
      chamadas.push(`${metodo} ${url}`)
      if (url.includes('/pedir-acesso')) {
        pedido = AGORA
        return new Response(JSON.stringify({ acesso_pedido_em: AGORA }), { status: 201 })
      }
      if (url.includes('/acessos')) return new Response(JSON.stringify({ itens: [] }), { status: 200 })
      if (url.includes(`/plataforma-suporte/chamados/${CHAMADO}`)) {
        return new Response(JSON.stringify(ficha(pedido)), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    }),
  )
  return chamadas
}

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>
        <PainelChamado chamadoId={CHAMADO} aoVoltar={() => undefined} />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Console: pedir acesso no chamado', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o botão pede o acesso e passa a mostrar que o pedido aguarda o dono', async () => {
    const chamadas = stubApi(null)
    renderizar()
    fireEvent.click(await screen.findByRole('button', { name: 'Pedir acesso' }))
    await waitFor(() => expect(chamadas.some((c) => c.startsWith('POST') && c.includes('/pedir-acesso'))).toBe(true))
    expect(await screen.findByText(/Aguarde o dono da loja permitir o acesso/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Pedir acesso' })).toBeNull()
  })

  it('com pedido pendente não oferece pedir de novo', async () => {
    stubApi(AGORA)
    renderizar()
    expect(await screen.findByText(/Aguarde o dono da loja permitir o acesso/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Pedir acesso' })).toBeNull()
  })
})
