// tania-r8v-31: o total e a linha do motoboy mostram o que falta pagar, não o total do período.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const loja = (nome: string, total: number, aPagar: number, pago: boolean) => ({
  loja_id: nome, loja_nome: nome, motoboy_id: nome, regime_pagamento: 'por_entrega', qtd_entregas: 1,
  entregas_centavos: total, fixo_centavos: 0, ajustes_centavos: 0, total_centavos: total, a_pagar_centavos: aPagar, pago,
})
let mockLancamentos: unknown[] = []
vi.mock('../api', () => ({
  useAcertoConta: () => ({
    isPending: false, isError: false, refetch: vi.fn(),
    data: {
      de: '2026-12-01', ate: '2026-12-20', total_centavos: 900, a_pagar_centavos: 400,
      depois_centavos: 500, depois_a_partir_de: '2026-12-21',
      motoboys: [{
        motoboy_conta_id: 'c1', motoboy_nome: 'Bruno', qtd_entregas: 2, qtd_entregas_a_pagar: 1, entregas_sem_taxa: 0,
        pedidos_com_problema: 0, total_centavos: 900, a_pagar_centavos: 400,
        lojas: [loja('Kenji', 500, 0, true), loja('Vó Lurdes', 400, 400, false)], lancamentos: mockLancamentos,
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

  it('avisa o valor em aberto depois do período e estende o "Até" pelo atalho (tania-r15-001)', () => {
    const aoEstender = vi.fn()
    render(<AcertoSomado de="2026-12-01" ate="2026-12-20" aoEstender={aoEstender} />)
    expect(screen.getByText(/R\$\s*5,00 em entregas que entram no próximo acerto \(a partir de 21\/12\/2026\)/)).toBeTruthy()
    expect(screen.getByText(/O acerto até 20\/12\/2026 já foi pago, então essas entregas ficam para o dia seguinte/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Incluir até 21\/12/ }))
    expect(aoEstender).toHaveBeenCalledWith('2026-12-21')
  })

  it('separa a data da loja nos lançamentos do motoboy (cida-r19-002)', () => {
    mockLancamentos = [{ id: 'l1', data: '2026-12-20', loja_nome: 'Marmitaria da Cida', descricao: null, valor_centavos: 500 }]
    render(<AcertoSomado de="2026-12-01" ate="2026-12-20" />)
    fireEvent.click(screen.getByRole('button', { name: /Bruno/ }))
    const data = screen.getByText('20/12/2026')
    const linha = data.closest('li')!
    expect(data.nextElementSibling?.textContent).toBe('·')
    expect(linha.textContent).toContain('20/12/2026·Marmitaria da Cida')
    mockLancamentos = []
  })
})
