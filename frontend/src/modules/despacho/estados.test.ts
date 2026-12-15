import { describe, expect, it } from 'vitest'
import { exigeConfirmarForaDaArea, textoPagamento, trocoALevar, trocoInsuficiente } from './estados'

const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`

describe('pagamento no despacho', () => {
  it('sem forma de pagamento avisa que não foi informado', () => {
    expect(textoPagamento({ forma_pagamento: null, troco_para_centavos: null, total_centavos: 5000 }, brl)).toBe(
      'Pagamento não informado',
    )
  })

  it('dinheiro com troco mostra a nota e o troco a levar', () => {
    const p = { forma_pagamento: 'dinheiro' as const, troco_para_centavos: 10000, total_centavos: 7500 }
    expect(textoPagamento(p, brl)).toBe('Dinheiro, troco para R$ 100,00')
    expect(trocoALevar(p)).toBe(2500)
  })

  it('sem troco ou com nota que não cobre o total não há troco a levar', () => {
    expect(trocoALevar({ forma_pagamento: 'pix', troco_para_centavos: null, total_centavos: 5000 })).toBeNull()
    expect(trocoALevar({ forma_pagamento: 'dinheiro', troco_para_centavos: 5000, total_centavos: 5000 })).toBeNull()
  })
})

describe('troco menor que o total', () => {
  it('avisa só quando é dinheiro e a nota não cobre o pedido', () => {
    expect(trocoInsuficiente({ forma_pagamento: 'dinheiro', troco_para_centavos: 5000, total_centavos: 7500 })).toBe(true)
    expect(trocoInsuficiente({ forma_pagamento: 'dinheiro', troco_para_centavos: 7500, total_centavos: 7500 })).toBe(false)
    expect(trocoInsuficiente({ forma_pagamento: 'dinheiro', troco_para_centavos: null, total_centavos: 7500 })).toBe(false)
    expect(trocoInsuficiente({ forma_pagamento: 'pix', troco_para_centavos: 100, total_centavos: 7500 })).toBe(false)
  })
})

describe('fora da área', () => {
  it('só pede confirmação quando está fora da área e a taxa é zero', () => {
    expect(exigeConfirmarForaDaArea({ fora_da_area: true, taxa_entrega_centavos: 0 })).toBe(true)
    expect(exigeConfirmarForaDaArea({ fora_da_area: true, taxa_entrega_centavos: 800 })).toBe(false)
    expect(exigeConfirmarForaDaArea({ fora_da_area: false, taxa_entrega_centavos: 0 })).toBe(false)
  })
})
