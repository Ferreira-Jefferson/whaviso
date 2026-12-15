// Endereço parcial: o erro diz quais campos faltam; em branco ou completo não reclama.
import { describe, expect, it } from 'vitest'
import { ENDERECO_VAZIO, enderecoFaltando } from './campos'

describe('enderecoFaltando', () => {
  it('em branco é opcional', () => {
    expect(enderecoFaltando({ ...ENDERECO_VAZIO })).toEqual([])
  })

  it('só bairro, cidade e UF: pede rua, número e CEP (caso da Patrícia)', () => {
    expect(enderecoFaltando({ ...ENDERECO_VAZIO, bairro: 'Centro', cidade: 'Campinas', uf: 'SP' })).toEqual([
      'Rua',
      'Número',
      'CEP (8 dígitos)',
    ])
  })

  it('CEP incompleto e UF de 1 letra contam como faltando', () => {
    const e = { logradouro: 'Rua A', numero: '1', complemento: '', bairro: 'B', cidade: 'C', uf: 'S', cep: '1234' }
    expect(enderecoFaltando(e)).toEqual(['UF (2 letras)', 'CEP (8 dígitos)'])
  })

  it('completo não reclama', () => {
    const e = { logradouro: 'Rua A', numero: '1', complemento: '', bairro: 'B', cidade: 'C', uf: 'SP', cep: '13000000' }
    expect(enderecoFaltando(e)).toEqual([])
  })
})
