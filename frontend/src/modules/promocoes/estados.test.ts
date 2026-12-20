import { describe, expect, it } from 'vitest'
import { diasParaApi, itensParaCombo, rotuloDias } from './estados'

describe('dias da semana da promoção', () => {
  it('nenhum dia ou os 7 dias viram null (vale sempre)', () => {
    expect(diasParaApi([])).toBeNull()
    expect(diasParaApi([0, 1, 2, 3, 4, 5, 6])).toBeNull()
  })
  it('ordena e tira repetidos', () => {
    expect(diasParaApi([5, 2, 2])).toEqual([2, 5])
  })
  it('rótulo curto para a lista', () => {
    expect(rotuloDias(null)).toBeNull()
    expect(rotuloDias([2])).toBe('Só terça')
    expect(rotuloDias([5, 1, 3])).toBe('Seg, Qua e Sex')
  })
})

describe('itens do combo', () => {
  it('não oferece item de R$ 0,00 nem item já escolhido (patricia r14)', () => {
    const catalogo = [
      { id: 'a', preco_centavos: 3000 },
      { id: 'b', preco_centavos: 0 },
      { id: 'c', preco_centavos: 1500 },
    ]
    const r = itensParaCombo(catalogo, [{ item_id: 'c' }])
    expect(r.disponiveis.map((i) => i.id)).toEqual(['a'])
    expect(r.semPreco).toBe(1)
  })
})
