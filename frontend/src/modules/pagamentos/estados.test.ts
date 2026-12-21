import { describe, expect, it } from 'vitest'
import { refPedido } from './estados'

describe('refPedido (patricia-r17-003)', () => {
  const id = '11111111-2222-3333-4444-5555554548da'
  it('mostra o código do pedido quando existe', () => {
    expect(refPedido(id, 'FDC-261220-014')).toBe('FDC-261220-014')
  })
  it('cai no id curto sem código', () => {
    expect(refPedido(id, null)).toBe('4548DA')
    expect(refPedido(id)).toBe('4548DA')
  })
})
