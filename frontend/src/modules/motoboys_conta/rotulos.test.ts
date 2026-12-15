import { describe, expect, it } from 'vitest'
import { rotuloQuantasLojas } from './rotulos'

describe('rotuloQuantasLojas', () => {
  it('conta só as lojas ativas e mostra a inativa à parte', () => {
    expect(rotuloQuantasLojas([{ ativo: true }, { ativo: false }])).toBe('1 loja · 1 inativa')
  })
  it('sem inativa, só a contagem', () => {
    expect(rotuloQuantasLojas([{ ativo: true }, { ativo: true }])).toBe('2 lojas')
    expect(rotuloQuantasLojas([{ ativo: true }])).toBe('1 loja')
  })
})
