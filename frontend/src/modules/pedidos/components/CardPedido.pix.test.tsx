// Cartão do pedido: selo "Pix pago" ou "Pix a confirmar" (cida r14, P3).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'

vi.mock('@/shared/tenant', () => ({ useTenant: () => ({ lojas: [], lojaAtiva: null }) }))

import { CardPedido } from './CardPedido'

const base = {
  id: 'p1', codigo: '261220-002', status: 'novo', origem: 'whatsapp', modalidade: 'entrega', total_centavos: 3000, qtd_itens: 1,
  cliente_nome: 'Ana', problema_motivo: null, motoboy_nome: null, corrida_id: null, ordem_parada: null, zona_id: null,
  forma_pagamento: 'pix', troco_para_centavos: null, observacao: null, endereco_resumo: 'Rua A, 10', agendado_para: null,
  sinal_centavos: 0, pago_online: false, situacao_pagamento: 'pix_a_confirmar', falta_receber_centavos: 3000, troco_centavos: null, troco_insuficiente: false, dinheiro_com_motoboy_centavos: 0, itens: [], fora_da_area: false, criado_em: new Date().toISOString(), destinos: [],
} as unknown as PedidoCard

function ver(card: Partial<PedidoCard>) {
  render(
    <CardPedido
      card={{ ...base, ...card }} agora={Date.now()} destacado={false} ocupado={false}
      aoAbrirDetalhe={() => undefined} aoArrastarInicio={() => undefined} aoArrastarFim={() => undefined}
    />,
  )
}

afterEach(cleanup)

describe('CardPedido: endereço (cida-r18-001)', () => {
  it('mostra o resumo do endereço como a api devolve (rua, número · bairro)', () => {
    ver({ endereco_resumo: 'Rua Doutor Zuquim, 100 · Limão' })
    expect(screen.getByText('Rua Doutor Zuquim, 100 · Limão')).toBeTruthy()
  })
})

describe('CardPedido: selo do Pix', () => {
  it('Pix com pagamento confirmado mostra "Pix pago"', () => {
    ver({ situacao_pagamento: 'pix_pago' })
    expect(screen.getByText('Pix pago')).toBeTruthy()
    expect(screen.queryByText('Pix a confirmar')).toBeNull()
  })
  it('Pix sem pagamento confirmado mostra "Pix a confirmar"', () => {
    ver({ situacao_pagamento: 'pix_a_confirmar' })
    expect(screen.getByText('Pix a confirmar')).toBeTruthy()
  })
  it('Pix com sinal recebido e saldo pendente não diz "Pix a confirmar" (patricia-r15-003)', () => {
    ver({ situacao_pagamento: 'pix_saldo_a_confirmar', sinal_centavos: 1000, total_centavos: 3000 })
    expect(screen.queryByText('Pix a confirmar')).toBeNull()
    expect(screen.getByText('Pix do saldo a confirmar')).toBeTruthy()
  })
  it('Pix confirmado com saldo a receber diz "Pix parcial", não "Pix pago" (patricia-r16-001)', () => {
    ver({ situacao_pagamento: 'pix_parcial', sinal_centavos: 5000, total_centavos: 15000 })
    expect(screen.getByText('Pix parcial')).toBeTruthy()
    expect(screen.queryByText('Pix pago')).toBeNull()
  })
  it('sinal que cobre o total não leva selo de Pix pendente', () => {
    ver({ situacao_pagamento: 'quitado', sinal_centavos: 3000, total_centavos: 3000 })
    expect(screen.queryByText(/a confirmar/)).toBeNull()
  })
  it('dinheiro sem pagamento online não mostra selo', () => {
    ver({ forma_pagamento: 'dinheiro', situacao_pagamento: 'a_receber' })
    expect(screen.queryByText(/Pix/)).toBeNull()
  })
})
