// marcos-r12-001: "Cliente retirou" numa encomenda com saldo em aberto ou de data futura pergunta antes de concluir.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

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
import Despacho from './Despacho'

const L1 = '11111111-1111-4111-8111-111111111111'
const LOJAS = [{ id: L1, nome: 'Doces da Patrícia', logo_url: null, cores: { primaria: '#b4532a' } }]

function retirada(o: Record<string, unknown>) {
  return {
    pedido_id: '33333333-3333-4333-8333-333333333333', loja_id: L1, loja_nome: 'Doces da Patrícia', codigo: '261220-001',
    status: 'pronto', total_centavos: 10000, zona_id: null, zona_nome: null, valor_motoboy_centavos: 0, fora_da_area: false,
    taxa_entrega_centavos: 0, forma_pagamento: 'pix', troco_para_centavos: null, fiado: false, origem: 'manual',
    cliente_nome: 'Marcos', motoboy_id: null, motoboy_nome: null, por_aplicativo: false,
    agendado_para: null, sinal_centavos: 0, pago_online: false, situacao_pagamento: 'quitado', falta_receber_centavos: 0, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false, sugestao_fora_da_area: null, endereco: { resumo: null, bairro: null, lat: null, lng: null },
    criado_em: '2026-12-20T15:00:00.000Z', ...o,
  }
}

describe('Despacho: Cliente retirou numa encomenda', () => {
  const posts: string[] = []
  let retiradas: unknown[] = []

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute('open') }
  })
  beforeEach(() => {
    posts.length = 0
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify(LOJAS), { status: 200 })
      if (init?.method === 'POST') {
        posts.push(url)
        return new Response('{}', { status: 200 })
      }
      if (url.endsWith('/v1/despacho')) {
        return new Response(JSON.stringify({ pedidos_prontos: [], retiradas_prontas: retiradas, pedidos_na_rua: [], corridas: [], motoboys: [] }), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function montar() {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider><ToastProvider><TenantProvider><MemoryRouter><Despacho /></MemoryRouter></TenantProvider></ToastProvider></AuthProvider>
      </QueryClientProvider>,
    )
  }

  it('encomenda com saldo em aberto: pergunta e só conclui ao confirmar', async () => {
    retiradas = [retirada({ agendado_para: '2026-12-20T15:00:00.000Z', sinal_centavos: 4000, falta_receber_centavos: 6000 })]
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Cliente retirou' }))
    expect(await screen.findByText(/Você recebeu os R\$\s?60,00 que faltam/)).toBeTruthy()
    expect(posts).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Dinheiro/ }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toContain('/retirado')
  })

  it('"Voltar" não conclui', async () => {
    retiradas = [retirada({ agendado_para: '2026-12-20T15:00:00.000Z', sinal_centavos: 0, falta_receber_centavos: 10000 })]
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Cliente retirou' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    expect(posts).toHaveLength(0)
  })

  it('retirada comum (sem encomenda) conclui sem pergunta de saldo, só com o toque da forma', async () => {
    retiradas = [retirada({})]
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Cliente retirou' }))
    expect(posts).toHaveLength(0)
    fireEvent.click(await screen.findByRole('button', { name: /^Dinheiro/ }))
    await waitFor(() => expect(posts).toHaveLength(1))
  })
})
