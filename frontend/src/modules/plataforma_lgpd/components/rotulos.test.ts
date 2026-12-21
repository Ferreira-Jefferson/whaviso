import { describe, expect, it } from 'vitest'
import { rotuloConta } from './rotulos'

describe('rotuloConta', () => {
  it('mostra o nome das lojas da conta (helena-r17-001)', () => {
    const r = rotuloConta({ nome: 'Marmitaria da Cida', qtd_lojas: 2, nomes_lojas: ['Marmitaria da Cida', 'Quentinhas da Cida'] })
    expect(r).toBe('Marmitaria da Cida: Marmitaria da Cida, Quentinhas da Cida')
  })

  it('diferencia contas de mesmo nome pelas lojas', () => {
    const a = rotuloConta({ nome: 'Cida', qtd_lojas: 1, nomes_lojas: ['Centro'] })
    const b = rotuloConta({ nome: 'Cida', qtd_lojas: 1, nomes_lojas: ['Limão'] })
    expect(a).not.toBe(b)
  })

  it('corta com +N passando de 2 lojas', () => {
    const r = rotuloConta({ nome: 'Rede', qtd_lojas: 5, nomes_lojas: ['A', 'B', 'C'] })
    expect(r).toBe('Rede: A, B +3')
  })

  it('conta sem loja', () => {
    expect(rotuloConta({ nome: 'Vazia', qtd_lojas: 0, nomes_lojas: [] })).toBe('Vazia (sem lojas)')
  })
})
