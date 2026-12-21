import { describe, expect, it } from 'vitest'
import { centavosDeTexto } from './centavosDeTexto'

describe('centavosDeTexto', () => {
  it.each([
    ['12,50', 1250],
    ['12.50', 1250],
    ['R$ 12,50', 1250],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['1.250', 125000],
    ['100', 10000],
    ['0,5', 50],
    ['0', 0],
    ['0,00', 0],
    ['  R$\u00a01.000,00  ', 100000],
    ['-12,50', 1250],
  ])('%s vira %i centavos', (entrada, esperado) => expect(centavosDeTexto(entrada)).toBe(esperado))

  it('devolve null para vazio e texto sem dígito', () => {
    expect(centavosDeTexto('')).toBeNull()
    expect(centavosDeTexto('R$')).toBeNull()
    expect(centavosDeTexto('grátis')).toBeNull()
  })
})
