// Kenji r3-005: a coluna Faturamento da tabela "Por loja" soma o total do cartão (salão incluído).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TabelaPorLoja } from './TabelaPorLoja'

const linha = (id: string, nome: string, fat: number, salao: number) => ({
  loja_id: id, loja_nome: nome, total_pedidos: 5, entregues: 5,
  faturamento_realizado_centavos: fat, faturamento_salao_centavos: salao,
  faturamento_em_andamento_centavos: 0, ticket_medio_centavos: 6430,
})

describe('TabelaPorLoja', () => {
  afterEach(cleanup)

  it('mostra o faturamento com o salão, a coluna "Do salão" e explica a regra', () => {
    render(
      <TabelaPorLoja
        linhas={[
          linha('11111111-1111-4111-8111-111111111111', 'Sushi', 51500, 11500),
          linha('22222222-2222-4222-8222-222222222222', 'Vó', 29100, 4800),
        ]}
      />,
    )
    expect(screen.getByText(/pedidos entregues mais o salão/)).toBeTruthy()
    expect(screen.getByText('Do salão')).toBeTruthy()
    expect(screen.getByText(/515,00/)).toBeTruthy()
    expect(screen.getByText(/291,00/)).toBeTruthy()
    expect(screen.getByText(/115,00/)).toBeTruthy()
  })
})
