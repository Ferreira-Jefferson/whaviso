import { describe, expect, it } from 'vitest'
import { erroCodigoMeta, erroIdMeta } from './validacao'

describe('erroIdMeta', () => {
  it('aceita só dígitos com tamanho razoável', () => {
    expect(erroIdMeta('109876543210987', 'ID do número')).toBeUndefined()
    expect(erroIdMeta('  109876543210987 ', 'ID do número')).toBeUndefined()
  })
  it('recusa vazio, letras e tamanho estranho', () => {
    expect(erroIdMeta('', 'ID do número')).toContain('Preencha')
    expect(erroIdMeta('12ab5678901234', 'ID da conta')).toContain('só números')
    expect(erroIdMeta('123', 'ID da conta')).toContain('10 a 20')
  })
})

describe('erroCodigoMeta', () => {
  it('aceita código longo sem espaços', () => {
    expect(erroCodigoMeta('AQBx1234567890abcdef')).toBeUndefined()
  })
  it('recusa vazio, com espaço e curto', () => {
    expect(erroCodigoMeta('')).toContain('Cole')
    expect(erroCodigoMeta('abc def ghi jkl')).toContain('espaços')
    expect(erroCodigoMeta('abc')).toContain('curto')
  })
})
