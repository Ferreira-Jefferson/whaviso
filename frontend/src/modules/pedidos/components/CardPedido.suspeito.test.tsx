// Cartão do pedido: alerta de cliente suspeito bem visível, com o motivo.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'

vi.mock('@/shared/tenant', () => ({ useTenant: () => ({ lojas: [], lojaAtiva: null }) }))

import { CardPedido } from './CardPedido'

const base = {
  id: 'p1',
  codigo: '261220-001',
  status: 'novo',
  origem: 'whatsapp',
  modalidade: 'entrega',
  total_centavos: 3000,
  qtd_itens: 1,
  cliente_nome: 'Ana',
  problema_motivo: null,
  motoboy_nome: null,
  referencia: null,
  corrida_id: null,
  ordem_parada: null,
  zona_id: null,
  forma_pagamento: 'pix',
  troco_para_centavos: null,
  observacao: null,
  endereco_resumo: 'Rua A, 10',
  agendado_para: null,
  sinal_centavos: 0,
  pago_online: false,
  situacao_pagamento: 'quitado', falta_receber_centavos: 0, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false,
  itens: [],
  fora_da_area: false,
  criado_em: new Date().toISOString(),
  destinos: [],
} as unknown as PedidoCard

function ver(card: Partial<PedidoCard>) {
  render(
    <CardPedido
      card={{ ...base, ...card }}
      agora={Date.now()}
      destacado={false}
      ocupado={false}
      aoAbrirDetalhe={() => {}}
      aoArrastarInicio={() => {}}
      aoArrastarFim={() => {}}
    />,
  )
}

describe('CardPedido: cliente suspeito', () => {
  afterEach(cleanup)

  it('mostra o alerta com o motivo', () => {
    ver({ cliente_suspeito: true, cliente_suspeito_motivo: 'Comprovante de outro dia' })
    const alerta = screen.getByRole('alert')
    expect(alerta.textContent).toContain('Cliente suspeito')
    expect(alerta.textContent).toContain('Comprovante de outro dia')
  })

  it('cliente comum não tem alerta', () => {
    ver({ cliente_suspeito: false })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('api antiga sem o campo não quebra', () => {
    ver({})
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
