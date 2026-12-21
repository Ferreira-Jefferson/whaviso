import { describe, expect, it } from 'vitest'
import { rotuloConta, rotulosContas } from './rotulos'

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

  it('contas iguais ganham a data de criação; conta única não muda (helena-r18-001)', () => {
    const c = (id: string, criado_em: string, nome = 'Cida') => ({ id, nome, criado_em, qtd_lojas: 1, nomes_lojas: ['Centro'] })
    const r = rotulosContas([c('a1', '2026-03-10T15:00:00Z'), c('b2', '2026-04-11T15:00:00Z'), c('c3', '2026-04-11T15:00:00Z', 'Outra')])
    expect(r[0]).toBe('Cida: Centro (criada em 10/03/2026)')
    expect(r[1]).toBe('Cida: Centro (criada em 11/04/2026)')
    expect(r[2]).toBe('Outra: Centro')
  })

  it('mesma data: acrescenta o início do id', () => {
    const c = (id: string) => ({ id, nome: 'Cida', criado_em: '2026-03-10T15:00:00Z', qtd_lojas: 1, nomes_lojas: ['Centro'] })
    const r = rotulosContas([c('aaaa-1'), c('bbbb-2')])
    expect(new Set(r).size).toBe(2)
  })
})
