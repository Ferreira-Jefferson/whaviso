import { describe, expect, it } from 'vitest'
import { diasParaApi, rotuloDias } from './estados'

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
