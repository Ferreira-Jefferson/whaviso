import { describe, expect, it } from 'vitest'
import { resumoEnderecoSemRepetir } from './endereco_resumo'

describe('resumoEnderecoSemRepetir', () => {
  it('não repete o bairro que já fecha o logradouro', () => {
    expect(resumoEnderecoSemRepetir('Rua Doutor Zuquim 100, Limão · Limão')).toBe('Rua Doutor Zuquim 100, Limão')
    expect(resumoEnderecoSemRepetir('Rua Doutor Zuquim 100, limao · Limão')).toBe('Rua Doutor Zuquim 100, limao')
  })
  it('mantém o bairro quando é diferente', () => {
    expect(resumoEnderecoSemRepetir('Rua A, 10 · Centro')).toBe('Rua A, 10 · Centro')
    expect(resumoEnderecoSemRepetir('Rua A, 10')).toBe('Rua A, 10')
  })
})
