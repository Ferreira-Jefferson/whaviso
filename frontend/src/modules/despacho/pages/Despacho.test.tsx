// Patricia r4-001: o pedido que está "Na rua" fecha na própria tela de Entregas, com a mesma
// transição da api que o quadro de Pedidos usa (POST /pedidos/:id/status, para: entregue).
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
const PEDIDO = '33333333-3333-4333-8333-333333333333'
const LOJAS = [{ id: L1, nome: 'Doces da Patrícia', logo_url: null, cores: { primaria: '#b4532a' } }]

const NA_RUA = {
  pedido_id: PEDIDO,
  loja_id: L1,
  loja_nome: 'Doces da Patrícia',
  codigo: '261215-001',
  status: 'saiu_entrega',
  total_centavos: 7500,
  zona_id: null,
  zona_nome: null,
  valor_motoboy_centavos: 0,
  fora_da_area: false,
  taxa_entrega_centavos: 800,
  forma_pagamento: 'pix',
  troco_para_centavos: null,
  fiado: false,
  origem: 'whatsapp',
  cliente_nome: 'Mariana',
  motoboy_id: null,
  motoboy_nome: null,
  por_aplicativo: true, agendado_para: null, sinal_centavos: 0, pago_online: false,
  situacao_pagamento: 'quitado', falta_receber_centavos: 0, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false, sugestao_fora_da_area: null,
  endereco: { resumo: 'Rua A, 10', bairro: 'Centro', lat: null, lng: null },
  criado_em: '2026-12-15T15:00:00.000Z',
}

describe('Despacho: Na rua', () => {
  const posts: Array<{ url: string; corpo: unknown }> = []
  let naRua = [NA_RUA]

  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute('open') }
  })

  beforeEach(() => {
    posts.length = 0
    naRua = [NA_RUA]
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify(LOJAS), { status: 200 })
        if (init?.method === 'POST') {
          posts.push({ url, corpo: JSON.parse(String(init.body)) })
          naRua = []
          return new Response('{}', { status: 200 })
        }
        if (url.endsWith('/v1/despacho')) {
          return new Response(
            JSON.stringify({ pedidos_prontos: [], retiradas_prontas: [], pedidos_na_rua: naRua, corridas: [], motoboys: [] }),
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

  it('o botão Entregue manda pedido > status > entregue e o pedido sai de Na rua', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <MemoryRouter>
                <Despacho />
              </MemoryRouter>
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /Entregue/ }))
    // A forma de pagamento é obrigatória no Entregue: um toque escolhe e entrega.
    expect(await screen.findByText('Como o cliente pagou?')).toBeTruthy()
    expect(posts).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Fiado' }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]?.url).toContain(`/v1/pedidos/${PEDIDO}/status`)
    expect(posts[0]?.corpo).toEqual({ para: 'entregue', forma_pagamento: 'fiado' })
    expect(await screen.findByText('Nenhum pedido na rua')).toBeTruthy()
  })

  // patricia-r2-p3-07: o menu chama a tela de "Entregas" e o título da página diz o mesmo.
  it('o título da página é Entregas, igual ao menu', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <MemoryRouter>
                <Despacho />
              </MemoryRouter>
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    const titulo = await screen.findByRole('heading', { level: 1 })
    expect(titulo.textContent).toMatch(/^Entregas/)
    expect(titulo.textContent).not.toMatch(/Despacho/)
  })
})
