import { describe, expect, it } from 'vitest'
import { calcularSinalCentavos } from './index'

describe('calcularSinalCentavos', () => {
  it('50% de R$ 100,01 dá R$ 50,01 (metade sobe)', () => {
    expect(calcularSinalCentavos(10001, 50)).toBe(5001)
  })
  it('percentual nulo, zero ou total zerado não pede sinal', () => {
    expect(calcularSinalCentavos(10000, null)).toBe(0)
    expect(calcularSinalCentavos(10000, 0)).toBe(0)
    expect(calcularSinalCentavos(0, 50)).toBe(0)
  })
  it('nunca passa do total', () => {
    expect(calcularSinalCentavos(10000, 100)).toBe(10000)
  })
  it('bolo de 2 kg da Patrícia: 50% de R$ 227,00 dá R$ 113,50', () => {
    expect(calcularSinalCentavos(22700, 50)).toBe(11350)
  })
})
