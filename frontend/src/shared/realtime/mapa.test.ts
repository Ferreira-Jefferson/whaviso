// kenji-r5: o "esperado" do caixa ficou defasado porque pedido entregue não invalidava o cache do caixa.
import { describe, expect, it } from 'vitest'
import { MAPA_INVALIDACAO } from './mapa'

describe('MAPA_INVALIDACAO', () => {
  it('pedido atualizado também refaz as consultas do caixa', () => {
    expect(MAPA_INVALIDACAO['pedido.atualizado']).toContain('caixa')
  })
})
