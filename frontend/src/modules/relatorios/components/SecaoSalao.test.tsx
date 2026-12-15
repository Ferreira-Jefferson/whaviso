// Patrícia r4: o bloco "Salão (mesas)" mostra custo e lucro pela ficha técnica; sem ficha, diz "sem custo cadastrado".
// Kenji r4: em "Todas as lojas" o rótulo da mesa já vem com a loja (o servidor monta).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const linha = (o: Record<string, unknown>) => ({
  chave: 'x', rotulo: 'Mesa 1', pedidos: 1, quantidade: 0, faturamento_centavos: 20000, ticket_medio_centavos: 20000,
  participacao: 0.5, custo_centavos: null, lucro_centavos: null, quantidade_sem_custo: 0, ...o,
})

vi.mock('../api', () => ({
  useSalao: () => ({
    data: {
      periodo: { de: '2026-03-10', ate: '2026-03-10' },
      linhas: [
        linha({ chave: 'a', rotulo: 'Mesa 1 (Loja A)', custo_centavos: 2000, lucro_centavos: 18000 }),
        linha({ chave: 'b', rotulo: 'Mesa 1 (Loja B)', faturamento_centavos: 8000, quantidade_sem_custo: 1 }),
      ],
      total_pedidos: 2,
      total_faturamento_centavos: 28000,
    },
  }),
  useDimensoes: () => ({ data: undefined }),
  useVendas: () => ({ data: undefined }),
}))

import { SecaoSalao } from './SecaoVendas'

describe('SecaoSalao', () => {
  afterEach(cleanup)

  it('mostra a loja na mesa, o custo e o lucro, e "sem custo cadastrado" quando falta ficha', () => {
    render(<SecaoSalao periodo={{ de: '2026-03-10', ate: '2026-03-10', lojas: 'todas' }} />)
    expect(screen.getAllByText('Mesa 1 (Loja A)').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Mesa 1 (Loja B)').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/20,00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/180,00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('sem custo cadastrado').length).toBeGreaterThan(0)
  })
})
