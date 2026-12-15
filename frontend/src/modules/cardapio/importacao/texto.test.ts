import { describe, expect, it } from 'vitest'
import { lerTexto, precoParaCentavos } from './texto'

describe('precoParaCentavos', () => {
  it.each([
    ['12,50', 1250],
    ['R$ 12,50', 1250],
    ['12.50', 1250],
    ['1.250,00', 125000],
    ['1,250.00', 125000],
    ['12', 1200],
    ['1.250', 125000],
  ])('%s', (entrada, esperado) => expect(precoParaCentavos(entrada)).toBe(esperado))

  it('recusa o que nao e preco', () => {
    expect(precoParaCentavos('')).toBeNull()
    expect(precoParaCentavos('grátis')).toBeNull()
  })
})

describe('lerTexto', () => {
  it('agrupa por categoria e usa Geral quando falta', () => {
    const r = lerTexto('X-Burger;25,90;Lanches\nCoca;6;Bebidas\nX-Salada;27,50;Lanches\nPudim;9')
    expect(r.itens).toBe(4)
    expect(r.lote.categorias.map((c) => [c.nome, c.itens.length])).toEqual([
      ['Lanches', 2],
      ['Bebidas', 1],
      ['Geral', 1],
    ])
    expect(r.lote.categorias[0]!.itens[0]).toMatchObject({ nome: 'X-Burger', preco_centavos: 2590, grupos: [] })
  })

  it('ignora o cabeçalho de CSV e aceita tab', () => {
    const r = lerTexto('nome\tpreço\tcategoria\nSuco\t7,5\tBebidas')
    expect(r.itens).toBe(1)
    expect(r.avisos).toEqual([])
  })

  it('avisa as linhas ruins sem perder as boas', () => {
    const r = lerTexto('Suco;abc;Bebidas\n;5;Bebidas\nÁgua;3,00;Bebidas')
    expect(r.itens).toBe(1)
    expect(r.avisos).toHaveLength(2)
    expect(r.avisos[0]).toContain('Linha 1')
  })

  it('virgula separa colunas quando o preco usa ponto', () => {
    expect(lerTexto('Pizza,45.00,Pizzas').lote.categorias[0]!.itens[0]!.preco_centavos).toBe(4500)
  })
})
