// Cida r4-001: pedido novo chega pelo realtime e a tela avisa, em qualquer aba (inclusive "Novo").
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
import { RealtimeProvider } from '@/shared/realtime'
import { TenantProvider } from '@/shared/tenant'
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import Pedidos from './Pedidos'

const L1 = '11111111-1111-4111-8111-111111111111'
const P = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const LOJAS = [{ id: L1, nome: 'Marmitaria da Cida', logo_url: null, cores: { primaria: '#b4532a' } }]

function card(n: number, status: string, cliente: string, origem = 'whatsapp') {
  return {
    id: P(n), codigo: `261215-00${n}`, status, origem, modalidade: 'entrega', total_centavos: 2200, qtd_itens: 1,
    cliente_nome: cliente, problema_motivo: null, motoboy_nome: null, corrida_id: null, ordem_parada: null, zona_id: null,
    forma_pagamento: 'dinheiro', troco_para_centavos: null, observacao: null, endereco_resumo: null, agendado_para: null,
    sinal_centavos: 0, itens: [{ quantidade: 1, nome: 'Marmita', opcoes: [], observacao: null }], fora_da_area: false,
    criado_em: new Date().toISOString(), destinos: [],
  }
}

describe('Pedidos: aviso de pedido novo', () => {
  let enviarSse: (t: string) => void = () => undefined
  let streamAberto = false
  let cards: Array<ReturnType<typeof card>> = []
  let urlsPedidos: string[] = []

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
    streamAberto = false
    urlsPedidos = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/realtime/stream')) {
          const enc = new TextEncoder()
          const body = new ReadableStream<Uint8Array>({
            start(c) {
              enviarSse = (t) => c.enqueue(enc.encode(t))
              streamAberto = true
            },
          })
          return new Response(body, { status: 200 })
        }
        if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify(LOJAS), { status: 200 })
        if (url.includes('/v1/pedidos')) {
          urlsPedidos.push(url)
          const origemFiltro = new URL(url).searchParams.get('origem')
          const col = (st: string) => ({
            itens: cards.filter((c) => c.status === st && (origemFiltro == null || c.origem === origemFiltro)),
            proximoCursor: null,
          })
          return new Response(
            JSON.stringify({ colunas: { novo: col('novo'), em_preparo: col('em_preparo'), pronto: col('pronto'), saiu_entrega: col('saiu_entrega'), entregue: col('entregue'), problema: col('problema') } }),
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
    document.documentElement.removeAttribute('style')
  })

  function montar() {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <RealtimeProvider urlBase="http://api.test">
                <MemoryRouter>
                  <Pedidos />
                </MemoryRouter>
              </RealtimeProvider>
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
  }

  const chegar = async (n: number) => {
    const payload = JSON.stringify({ pedido_id: P(n), loja_id: L1, status: 'novo' })
    await act(async () => {
      enviarSse(`id: ${n}\nevent: pedido.atualizado\ndata: ${payload}\n\n`)
    })
  }

  it('avisa com o nome do cliente mesmo com a aba "Novo" aberta', async () => {
    cards = [card(1, 'novo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    await waitFor(() => expect(streamAberto).toBe(true))
    cards = [card(1, 'novo', 'Ana'), card(2, 'novo', 'Dona Lourdes')]
    await chegar(2)
    expect(await screen.findByText('Chegou um pedido novo de Dona Lourdes.')).toBeTruthy()
  })

  it('avisa e marca a aba "Novo" quando a dona está em outra aba', async () => {
    cards = [card(1, 'em_preparo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    await waitFor(() => expect(streamAberto).toBe(true))
    cards = [card(1, 'em_preparo', 'Ana'), card(2, 'novo', 'Seu Jorge')]
    await chegar(2)
    expect(await screen.findByText('Chegou um pedido novo de Seu Jorge.')).toBeTruthy()
  })

  it('não avisa de novo o pedido que já estava na tela', async () => {
    cards = [card(1, 'novo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    await chegar(1)
    await act(async () => undefined)
    expect(screen.queryByText(/Chegou um pedido novo/)).toBeNull()
  })

  it('botão Novo pedido existe (a tela montou inteira)', async () => {
    cards = []
    montar()
    expect(await screen.findAllByRole('button', { name: /Novo pedido/ })).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /Novo pedido/ })[0]!)
  })

  it('cartão mostra a origem e o filtro "iFood" pede só os pedidos do iFood', async () => {
    cards = [card(1, 'novo', 'Ana', 'whatsapp'), card(2, 'novo', 'Beto', 'ifood'), card(3, 'novo', 'Caio', 'outro')]
    montar()
    await screen.findByText('261215-001')
    expect(screen.getAllByText('iFood').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Outra plataforma').length).toBeGreaterThan(1)

    const grupo = screen.getByRole('radiogroup', { name: 'Origem' })
    fireEvent.click(within(grupo).getByRole('radio', { name: 'iFood' }))
    await waitFor(() => expect(screen.queryByText('261215-001')).toBeNull())
    expect(screen.getByText('261215-002')).toBeTruthy()
    expect(screen.queryByText('261215-003')).toBeNull()
    expect(urlsPedidos.some((u) => u.includes('origem=ifood'))).toBe(true)
  })
})
