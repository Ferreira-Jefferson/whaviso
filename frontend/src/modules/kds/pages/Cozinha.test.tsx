// Falha ao carregar os itens de um pedido: o cartão avisa e deixa tentar de novo, em vez de carregar para sempre.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
import Cozinha from './Cozinha'

const L1 = '11111111-1111-4111-8111-111111111111'
const P1 = '00000000-0000-4000-8000-000000000001'

const card = {
  id: P1, codigo: '261215-001', status: 'novo', origem: 'whatsapp', modalidade: 'retirada', total_centavos: 2200, qtd_itens: 1,
  cliente_nome: 'Ana', cliente_suspeito: false, cliente_suspeito_motivo: null, problema_motivo: null, motoboy_nome: null, corrida_id: null, ordem_parada: null, zona_id: null,
  forma_pagamento: 'dinheiro', troco_para_centavos: null, observacao: null, endereco_resumo: null, agendado_para: null,
  sinal_centavos: 0, pago_online: false, situacao_pagamento: 'quitado', falta_receber_centavos: 0, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false,
  itens: [{ quantidade: 1, nome: 'Marmita', opcoes: [], observacao: null }], fora_da_area: false, criado_em: new Date().toISOString(), destinos: [],
}

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })

describe('Cozinha: falha ao carregar os itens', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra o erro no cartão e busca de novo ao tocar em "Tentar de novo"', async () => {
    let chamadasDetalhe = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream(), { status: 200 })
        if (url.endsWith('/v1/lojas')) return json([{ id: L1, nome: 'Marmitaria', logo_url: null, cores: { primaria: '#b4532a' } }])
        if (url.endsWith('/v1/acessos/minhas')) return json({ por_loja: { [L1]: ['pedidos:ver'] } })
        if (url.endsWith(`/v1/pedidos/${P1}`)) {
          chamadasDetalhe += 1
          return json({ error: { code: 'erro_interno', message: 'Falhou.' } }, 500)
        }
        if (url.includes('/v1/pedidos')) {
          const col = (itens: unknown[] = []) => ({ itens, proximoCursor: null })
          return json({ colunas: { novo: col([card]), em_preparo: col(), pronto: col(), saiu_entrega: col(), entregue: col(), problema: col(), cancelado: col() } })
        }
        return json({}, 404)
      }),
    )
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <RealtimeProvider urlBase="http://api.test">
                <MemoryRouter>
                  <Cozinha />
                </MemoryRouter>
              </RealtimeProvider>
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )

    const cartao = await screen.findByRole('article')
    expect(await within(cartao).findByText('Itens não carregaram')).toBeTruthy()
    expect(within(cartao).queryByText('Carregando itens...')).toBeNull()

    const antes = chamadasDetalhe
    fireEvent.click(within(cartao).getByRole('button', { name: 'Tentar de novo' }))
    await vi.waitFor(() => expect(chamadasDetalhe).toBe(antes + 1))
    expect(await within(cartao).findByText('Itens não carregaram')).toBeTruthy()
  })
})
