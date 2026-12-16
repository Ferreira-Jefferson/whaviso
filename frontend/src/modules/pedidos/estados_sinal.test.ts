// Patrícia (L10A): o card da encomenda entregue não diz que falta receber.
import { describe, expect, it } from 'vitest'
import { saldoDoPedido, textoSinalDoCard } from './estados'

const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`

describe('sinal no card da encomenda', () => {
  it('encomenda em andamento mostra o que falta receber', () => {
    expect(textoSinalDoCard(15000, 7500, 'em_preparo', brl)).toBe('Sinal R$ 75,00 · Falta receber R$ 75,00')
  })
  it('encomenda entregue ou retirada diz que foi paga por inteiro', () => {
    expect(textoSinalDoCard(15000, 7500, 'entregue', brl)).toBe('Sinal R$ 75,00 · Pago por inteiro')
    expect(saldoDoPedido(15000, 7500, 'entregue')).toBe(0)
  })
})
