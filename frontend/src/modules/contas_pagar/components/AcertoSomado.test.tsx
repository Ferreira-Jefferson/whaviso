// tania-r8v-31: o total e a linha do motoboy mostram o que falta pagar, não o total do período.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const loja = (nome: string, total: number, aPagar: number, pago: boolean) => ({
  loja_id: nome, loja_nome: nome, motoboy_id: nome, regime_pagamento: 'por_entrega', qtd_entregas: 1,
  entregas_centavos: total, fixo_centavos: 0, ajustes_centavos: 0, total_centavos: total, a_pagar_centavos: aPagar, pago,
})
vi.mock('../api', () => ({
  useAcertoConta: () => ({
    isPending: false, isError: false, refetch: vi.fn(),
    data: {
      de: '2026-12-01', ate: '2026-12-20', total_centavos: 900, a_pagar_centavos: 400,
      motoboys: [{
        motoboy_conta_id: 'c1', motoboy_nome: 'Bruno', qtd_entregas: 2, qtd_entregas_a_pagar: 1, entregas_sem_taxa: 0,
        pedidos_com_problema: 0, total_centavos: 900, a_pagar_centavos: 400,
        lojas: [loja('Kenji', 500, 0, true), loja('Vó Lurdes', 400, 400, false)], lancamentos: [],
      }],
    },
  }),
}))

import { AcertoSomado } from './AcertoSomado'

afterEach(cleanup)

describe('AcertoSomado', () => {
  it('mostra o que falta pagar no cartão e na linha do motoboy, com o total do período à parte', () => {
    render(<AcertoSomado de="2026-12-01" ate="2026-12-20" />)
    expect(screen.getAllByText(/R\$\s*4,00/).length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText(/^R\$\s*9,00$/)).toBeNull()
    expect(screen.getByText(/de R\$\s*9,00 no período/)).toBeTruthy()
  })
})
