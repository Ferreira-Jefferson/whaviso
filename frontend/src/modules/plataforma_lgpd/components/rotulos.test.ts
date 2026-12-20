import { describe, expect, it } from 'vitest'
import { rotuloConta } from './rotulos'

describe('rotuloConta', () => {
  it('diferencia contas de mesmo nome pela data de criação', () => {
    const a = rotuloConta({ nome: 'Marmitaria da Cida', qtd_lojas: 1, criado_em: '2026-12-01T15:00:00.000Z' })
    const b = rotuloConta({ nome: 'Marmitaria da Cida', qtd_lojas: 2, criado_em: '2026-12-02T15:30:00.000Z' })
    expect(a).not.toBe(b)
    expect(a).toContain('1 loja,')
    expect(b).toContain('2 lojas,')
    expect(a).toContain('Marmitaria da Cida')
  })
})
