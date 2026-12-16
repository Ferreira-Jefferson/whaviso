import { describe, expect, it } from 'vitest'
import { rotuloPrecoItem } from './preco_item'

const tamanho = (...precos: number[]) => ({
  tipo: 'tamanho',
  aplica_a_opcao_id: null,
  opcoes: precos.map((p) => ({ preco_centavos: p, disponivel: true })),
})

describe('rotuloPrecoItem', () => {
  it('item com preço próprio mostra o preço', () => {
    expect(rotuloPrecoItem({ preco_centavos: 1800, grupos: [] })).toBe('R$ 18,00')
  })
  it('preço dos tamanhos mostra "a partir de" o menor tamanho', () => {
    expect(rotuloPrecoItem({ preco_centavos: 0, grupos: [tamanho(9000, 6000, 12000)] })).toBe('a partir de R$ 60,00')
  })
  it('sem tamanho com valor mantém R$ 0,00', () => {
    expect(rotuloPrecoItem({ preco_centavos: 0, grupos: [] })).toBe('R$ 0,00')
  })
})
