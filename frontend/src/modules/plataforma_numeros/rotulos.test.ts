import { describe, expect, it } from 'vitest'
import { codigoDaConta } from './rotulos'

describe('codigoDaConta (helena-r14-002)', () => {
  it('contas de mesmo nome ganham códigos diferentes', () => {
    expect(codigoDaConta('aaaaaaaa-1111-4111-8111-111111111111')).toBe('código aaaaaaaa')
    expect(codigoDaConta('bbbbbbbb-1111-4111-8111-111111111111')).not.toBe(codigoDaConta('aaaaaaaa-1111-4111-8111-111111111111'))
  })
})
