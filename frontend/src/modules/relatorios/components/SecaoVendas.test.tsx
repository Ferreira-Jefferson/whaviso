// Marcos r8 e cida-r21-002: a tela mostra a conta do faturamento até o caixa, com as parcelas da api.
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
  useFaturamento: () => ({
    isPending: false,
    isError: false,
    data: {
      periodo: { de: '2026-12-16', ate: '2026-12-16' },
      produtos_pedidos_centavos: 9100, produtos_salao_centavos: 4000, faturamento_centavos: 13100,
      taxa_entrega_centavos: 500, total_vendido_centavos: 13600, sinais_centavos: 1800,
      vendas_diretas_caixa_centavos: 1200, fiado_recebido_centavos: 700, fiado_das_vendas_centavos: 1500,
      a_devolver_centavos: 800, caixa_centavos: 15000,
    },
  }),
}))

import { SecaoVendas } from './SecaoVendas'
import { linhasDaPonte } from '../ponte'

describe('SecaoVendas', () => {
  afterEach(cleanup)

  it('mostra a ponte do faturamento até o caixa, com a taxa de entrega à parte', () => {
    render(<SecaoVendas periodo={{ de: '2026-12-16', ate: '2026-12-16', lojas: 'ativa' }} />)
    expect(screen.queryByTestId('nota-diferenca-caixa')).toBeNull()
    expect(screen.getByTestId('ponte-faturamento').textContent).toContain('131,00')
    expect(screen.getByTestId('ponte-taxa').textContent).toContain('5,00')
    expect(screen.getByTestId('ponte-total').textContent).toContain('136,00')
    expect(screen.getByTestId('ponte-secao').textContent).toContain('Do faturamento até o caixa')
  })

  it('a ordem da conta e o sinal de cada parcela', () => {
    const d = {
      periodo: { de: '2026-12-16', ate: '2026-12-16' }, produtos_pedidos_centavos: 0, produtos_salao_centavos: 0,
      faturamento_centavos: 100, taxa_entrega_centavos: 10, total_vendido_centavos: 110, sinais_centavos: 20,
      vendas_diretas_caixa_centavos: 0, fiado_recebido_centavos: 30, fiado_das_vendas_centavos: 5,
      a_devolver_centavos: 7, caixa_centavos: 148,
    }
    const l = linhasDaPonte(d)
    expect(l.map((x) => x.chave)).toEqual(
      ['faturamento', 'taxa', 'total', 'sinais', 'diretas', 'fiado-recebido', 'fiado-vendas', 'devolver', 'caixa'])
    expect(l.filter((x) => x.sinal === '-').map((x) => x.chave)).toEqual(['fiado-vendas', 'devolver'])
  })
})
