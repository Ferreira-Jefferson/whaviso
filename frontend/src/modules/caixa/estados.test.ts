import { describe, expect, it } from 'vitest'
import { avisoFecharAntesDaAbertura, textoAntesDaAbertura, textoFiado } from './estados'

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

describe('avisoFecharAntesDaAbertura (patricia-r8v-09, patricia-r17-001)', () => {
  it('não conta sinal de pedido não entregue como entregue', () => {
    const t = avisoFecharAntesDaAbertura({ qtd: 8, total_centavos: 76500, qtd_entregues: 1, total_entregues_centavos: 4000 }, brl)
    expect(t).toContain('foi entregue 1 pedido (R$ 40,00)')
    expect(t).toContain('foram recebidos os sinais de 7 pedidos ainda não entregues (R$ 725,00)')
    expect(t).not.toContain('8 pedidos entregues')
  })
})

describe('textoFiado (joana-r12-001)', () => {
  it('mostra quanto do fiado marcado já foi pago e quanto ainda devem', () => {
    expect(
      textoFiado({ fiado_marcado_centavos: 4800, fiado_marcado_quitado_centavos: 2400, fiado_em_aberto_centavos: 2400, fiado_em_aberto_qtd: 1 }, brl),
    ).toBe('Fiado marcado neste turno: R$ 48,00 (R$ 24,00 já pagos). Total que ainda devem: R$ 24,00 (1 pedido). O fiado só entra no recebido na baixa.')
  })
  it('sem baixa, não fala de pagos', () => {
    expect(
      textoFiado({ fiado_marcado_centavos: 2400, fiado_marcado_quitado_centavos: 0, fiado_em_aberto_centavos: 2400, fiado_em_aberto_qtd: 1 }, brl),
    ).not.toContain('já pagos')
  })
})
