import { describe, expect, it } from 'vitest'
import { precisaPerguntarForma, seloDaSituacao, textoPagamento } from './pagamento_pedido'

const fmt = (c: number) => `R$ ${(c / 100).toFixed(2)}`

describe('textoPagamento', () => {
  it('dinheiro com troco diz para quanto', () => {
    expect(textoPagamento({ forma_pagamento: 'dinheiro', troco_para_centavos: 5000, situacao_pagamento: 'a_receber' }, fmt)).toBe('Dinheiro, troco para R$ 50.00')
  })
  it('fiado não manda cobrar', () => {
    expect(textoPagamento({ forma_pagamento: 'dinheiro', troco_para_centavos: null, situacao_pagamento: 'fiado' }, fmt)).toContain('não cobrar')
  })
  it('sem forma diz que não foi informado; cartão usa o rótulo único', () => {
    expect(textoPagamento({ forma_pagamento: null, troco_para_centavos: null, situacao_pagamento: 'a_receber' }, fmt)).toBe('Pagamento não informado')
    expect(textoPagamento({ forma_pagamento: 'credito', troco_para_centavos: null, situacao_pagamento: 'a_receber' }, fmt)).toBe('Cartão de crédito')
  })
})

describe('seloDaSituacao', () => {
  it('traduz só as situações de Pix', () => {
    expect(seloDaSituacao('pix_pago')).toBe('Pix pago')
    expect(seloDaSituacao('pix_parcial')).toBe('Pix parcial')
    expect(seloDaSituacao('pix_a_confirmar')).toBe('Pix a confirmar')
    expect(seloDaSituacao('pix_saldo_a_confirmar')).toBe('Pix do saldo a confirmar')
    expect(seloDaSituacao('quitado')).toBeNull()
    expect(seloDaSituacao('a_receber')).toBeNull()
  })
})

describe('precisaPerguntarForma', () => {
  it('só o fiado e o Pix pago dispensam a pergunta', () => {
    expect(precisaPerguntarForma('fiado')).toBe(false)
    expect(precisaPerguntarForma('pix_pago')).toBe(false)
    for (const s of ['a_receber', 'quitado', 'pix_parcial', 'pix_a_confirmar', 'pix_saldo_a_confirmar'] as const) {
      expect(precisaPerguntarForma(s)).toBe(true)
    }
  })
})
