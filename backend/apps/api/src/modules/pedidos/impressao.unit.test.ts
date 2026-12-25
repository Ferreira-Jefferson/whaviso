import { describe, expect, it } from 'vitest'
import { conteudoQrComanda } from '@whaviso/shared/comanda_qr'
import { comandaEscpos, comandaHtml, comandaTexto } from './impressao'
import type { PedidoDetalheSaida } from './schemas'

const ID = '3f2b8c1e-9d47-4a6b-8e21-0c5d7f9a1b34'

/** Só os campos que a comanda lê; o resto do detalhe não interessa aqui. */
const pedido = (modalidade: 'entrega' | 'retirada'): PedidoDetalheSaida =>
  ({
    id: ID, codigo: '101', modalidade, criado_em: '2026-12-25T15:00:00.000Z', itens: [], cliente: null,
    endereco: null, subtotal_centavos: 1000, taxa_entrega_centavos: 0, total_centavos: 1000,
    forma_pagamento: null, troco_para_centavos: null, observacao: null,
  }) as unknown as PedidoDetalheSaida

const bytes = (p: PedidoDetalheSaida) => Buffer.from(comandaEscpos(p, 48), 'base64').toString('latin1')

describe('QR Code na comanda', () => {
  it('entrega leva o QR do pedido no HTML e na térmica', () => {
    const p = pedido('entrega')
    expect(comandaHtml(p)).toContain('aria-label="QR Code do pedido"')
    expect(bytes(p)).toContain(conteudoQrComanda(ID))
  })

  it('retirada não leva QR', () => {
    const p = pedido('retirada')
    expect(comandaHtml(p)).not.toContain('QR Code')
    expect(bytes(p)).not.toContain('WV1:')
  })

  it('o código do pedido continua legível, para digitar se a foto falhar', () => {
    expect(comandaTexto(pedido('entrega'), 32).split('\n')[0]).toBe('PEDIDO 101')
  })
})
