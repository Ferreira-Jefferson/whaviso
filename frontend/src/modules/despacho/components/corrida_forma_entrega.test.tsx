// Concluir a corrida pergunta a forma de pagamento só dos pedidos que ainda não têm.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/shared/ui'
import type { Corrida } from '../api'
import { CorridaCard } from './CorridaCard'

const post = vi.fn(async () => ({}))
vi.mock('@/shared/api_client', async (orig) => ({
  ...(await orig<typeof import('@/shared/api_client')>()),
  apiClient: { post: (...a: unknown[]) => post(...(a as [])), get: vi.fn(), put: vi.fn(), delete: vi.fn(), patch: vi.fn() },
}))

type Parada = Corrida['paradas'][number]

function parada(n: number, o: Partial<Parada>): Parada {
  return {
    pedido_id: `11111111-1111-4111-8111-11111111111${n}`,
    loja_id: '33333333-3333-4333-8333-333333333333',
    loja_nome: 'Fornada Doceria',
    codigo: `261220-00${n}`,
    status: 'saiu_entrega',
    ordem_parada: n,
    total_centavos: 3000,
    zona_id: null, zona_nome: null, valor_motoboy_centavos: 500, fora_da_area: false, taxa_entrega_centavos: 500,
    forma_pagamento: null, troco_para_centavos: null, fiado: false,
    situacao_pagamento: 'a_receber', falta_receber_centavos: 3000, troco_centavos: null,
    dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false,
    origem: 'whatsapp', cliente_nome: 'Mariana',
    endereco: { resumo: 'Rua A, 10', bairro: 'Moema', lat: null, lng: null },
    ...o,
  } as Parada
}

function corridaCom(paradas: Parada[]): Corrida {
  return {
    id: '99999999-9999-4999-8999-999999999999', status: 'despachada', cancelada: false, sugerida: false,
    motoboy_id: '88888888-8888-4888-8888-888888888888', motoboy_nome: 'Diego',
    despachada_em: '2026-12-20T15:00:00.000Z', concluida_em: null, criado_em: '2026-12-20T14:00:00.000Z',
    valor_motoboy_total_centavos: 1000, dinheiro_com_motoboy_centavos: 0, paradas,
  } as unknown as Corrida
}

function montar(c: Corrida) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider><CorridaCard corrida={c} motoboys={[]} /></ToastProvider>
    </QueryClientProvider>,
  )
}

beforeAll(() => {
  // jsdom não implementa showModal/close.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute('open') }
})

afterEach(() => { cleanup(); post.mockClear() })

describe('CorridaCard: forma de pagamento ao concluir', () => {
  it('conclui direto quando todos os pedidos já têm forma, fiado ou Pix pago', async () => {
    montar(corridaCom([parada(1, { forma_pagamento: 'dinheiro' }), parada(2, { situacao_pagamento: 'fiado', fiado: true })]))
    fireEvent.click(screen.getByRole('button', { name: 'Concluir corrida' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect(post).toHaveBeenCalledWith('/despacho/corridas/99999999-9999-4999-8999-999999999999/concluir', undefined)
    expect(document.querySelector('dialog[open]')).toBeNull()
  })

  it('pergunta só o pedido sem forma e envia a escolha junto', async () => {
    montar(corridaCom([parada(1, { forma_pagamento: 'pix' }), parada(2, {})]))
    fireEvent.click(screen.getByRole('button', { name: 'Concluir corrida' }))
    await waitFor(() => expect(document.querySelector('dialog[open]')).not.toBeNull())
    expect(document.querySelector('dialog[open]')?.textContent).toContain('Pedido 261220-002')
    expect(post).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Fiado' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect(post).toHaveBeenCalledWith(
      '/despacho/corridas/99999999-9999-4999-8999-999999999999/concluir',
      { body: { formas: { '11111111-1111-4111-8111-111111111112': 'fiado' } } },
    )
  })
})
