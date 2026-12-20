import { describe, expect, it } from 'vitest'
import { rotulosEtapas } from './estados'

describe('rotulosEtapas', () => {
  it('mostra só o nome legível, sem o id técnico', () => {
    const r = rotulosEtapas([{ id: 'saudacao', tipo: 'saudacao' }, { id: 'pedir_categoria', tipo: 'pedir_categoria' }], [])
    expect(r[0]?.rotulo).toBe('Saudação')
    expect(r.every((e) => !e.rotulo.includes('('))).toBe(true)
  })
  it('numera etapas do mesmo tipo', () => {
    const r = rotulosEtapas([{ id: 'a', tipo: 'saudacao' }, { id: 'b', tipo: 'saudacao' }], [])
    expect(r.map((e) => e.rotulo)).toEqual(['Saudação', 'Saudação 2'])
  })
})
