// kenji-r5: o "esperado" do caixa ficou defasado porque pedido entregue não invalidava o cache do caixa.
import { describe, expect, it } from 'vitest'
import { MAPA_INVALIDACAO } from './mapa'

describe('MAPA_INVALIDACAO', () => {
  it('pedido atualizado também refaz as consultas do caixa', () => {
    expect(MAPA_INVALIDACAO['pedido.atualizado']).toContain('caixa')
  })

  // patricia-r6-001: comanda do salão fechada em outra aba ou aparelho muda o esperado do caixa.
  it('caixa atualizado (fechamento de comanda do salão) refaz o caixa e o dashboard', () => {
    expect(MAPA_INVALIDACAO['caixa.atualizado']).toEqual(expect.arrayContaining(['caixa', 'dashboard']))
  })
})
