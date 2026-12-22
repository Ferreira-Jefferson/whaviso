import { describe, expect, it } from 'vitest'
import { rotuloConta, rotuloLoja } from './rotulo_entidade'

describe('rótulo de loja e de conta', () => {
  it('a loja leva o código público e a conta leva o código curto do id', () => {
    expect(rotuloLoja({ nome: 'Pizzaria', codigo_publico: 'ab12cd34ef' })).toBe('Pizzaria (código ab12cd34ef)')
    expect(rotuloConta({ nome: 'Grupo', id: '12345678-aaaa-4bbb-8ccc-ddddeeeeffff' })).toBe('Grupo (código 12345678)')
  })

  it('nomes iguais com códigos diferentes geram rótulos diferentes', () => {
    const a = rotuloLoja({ nome: 'Pizzaria', codigo_publico: 'aaaaaaaaaa' })
    const b = rotuloLoja({ nome: 'Pizzaria', codigo_publico: 'bbbbbbbbbb' })
    expect(a).not.toBe(b)
  })
})
