// Marcos r8: o relatório de vendas e o caixa têm totais diferentes por regra. A tela diz por quê.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api', () => ({
  useDimensoes: () => ({ data: undefined }),
  useSalao: () => ({ data: undefined }),
  useVendas: () => ({
    isPending: false,
    isError: false,
    isFetching: false,
    data: {
      agrupar_por: 'item', linhas: [], total_pedidos: 0, total_faturamento_centavos: 2600,
      total_custo_centavos: null, total_lucro_centavos: null, total_quantidade_sem_custo: 0,
    },
  }),
}))

import { SecaoVendas } from './SecaoVendas'

describe('SecaoVendas', () => {
  afterEach(cleanup)

  it('explica que o faturamento não é o total do caixa', () => {
    render(<SecaoVendas periodo={{ de: '2026-12-16', ate: '2026-12-16', lojas: 'ativa' }} />)
    const nota = screen.getByTestId('nota-diferenca-caixa')
    expect(nota.textContent).toContain('só os itens dos pedidos entregues')
    expect(nota.textContent).toContain('sem a taxa de entrega')
    expect(nota.textContent).toContain('vendas lançadas direto no caixa')
  })
})
