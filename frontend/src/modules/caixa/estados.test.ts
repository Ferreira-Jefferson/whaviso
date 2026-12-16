import { describe, expect, it } from 'vitest'
import { textoAntesDaAbertura } from './estados'

const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`

describe('textoAntesDaAbertura', () => {
  it('só entregues: fala de pedidos entregues', () => {
    expect(
      textoAntesDaAbertura({ qtd: 1, total_centavos: 25500, qtd_entregues: 1, total_entregues_centavos: 25500 }, brl),
    ).toBe('Hoje, antes de abrir o caixa, foi entregue 1 pedido (R$ 255,00).')
  })

  it('separa o sinal de encomenda ainda não entregue do que foi entregue', () => {
    expect(
      textoAntesDaAbertura({ qtd: 3, total_centavos: 25500, qtd_entregues: 1, total_entregues_centavos: 15000 }, brl),
    ).toBe(
      'Hoje, antes de abrir o caixa, foi entregue 1 pedido (R$ 150,00) e foram recebidos os sinais de 2 pedidos ainda não entregues (R$ 105,00).',
    )
  })

  it('só sinais: não diz que foi entregue', () => {
    const t = textoAntesDaAbertura({ qtd: 1, total_centavos: 7500, qtd_entregues: 0, total_entregues_centavos: 0 }, brl)
    expect(t).toBe('Hoje, antes de abrir o caixa, foi recebido o sinal de 1 pedido ainda não entregue (R$ 75,00).')
    expect(t).not.toContain('foi entregue')
  })
})
