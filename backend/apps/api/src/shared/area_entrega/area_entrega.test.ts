import { describe, expect, it } from 'vitest'
import { pedidoForaDaArea, type ZonaAtiva } from './index'

const entrega = (bairro: string | null, zona_id: string | null = null) =>
  ({ modalidade: 'entrega', zona_id, bairro }) as const

const raio: ZonaAtiva = { tipo: 'raio', bairro: null }
const vila: ZonaAtiva = { tipo: 'bairro', bairro: 'Vila Madalena' }

describe('pedidoForaDaArea', () => {
  it('loja sem zona nunca marca', () => {
    expect(pedidoForaDaArea([], entrega('Jardim Paulista'))).toBe(false)
  })

  it('retirada e pedido com zona nunca marcam', () => {
    expect(pedidoForaDaArea([vila], { modalidade: 'retirada', zona_id: null, bairro: null })).toBe(false)
    expect(pedidoForaDaArea([vila, raio], entrega('Jardim Paulista', 'zona-1'))).toBe(false)
  })

  it('zona de raio ativa não esconde o aviso de um bairro sem zona', () => {
    expect(pedidoForaDaArea([vila, raio], entrega('Jardim Paulista'))).toBe(true)
    expect(pedidoForaDaArea([raio], entrega(null))).toBe(true)
  })

  it('bairro com zona de bairro ativa não marca, mesmo com raio', () => {
    expect(pedidoForaDaArea([vila, raio], entrega('vila  madalena'))).toBe(false)
  })
})
