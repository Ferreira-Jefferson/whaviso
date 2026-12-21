import { describe, expect, it } from 'vitest'
import { exigeConfirmarForaDaArea } from './estados'

describe('fora da área', () => {
  it('só pede confirmação quando está fora da área e a taxa é zero', () => {
    expect(exigeConfirmarForaDaArea({ fora_da_area: true, taxa_entrega_centavos: 0 })).toBe(true)
    expect(exigeConfirmarForaDaArea({ fora_da_area: true, taxa_entrega_centavos: 800 })).toBe(false)
    expect(exigeConfirmarForaDaArea({ fora_da_area: false, taxa_entrega_centavos: 0 })).toBe(false)
  })
})
