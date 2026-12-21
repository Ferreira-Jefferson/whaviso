// Kenji r5: em "Todas as lojas" o subtítulo não pode dizer "da sua loja". Patrícia r5-002: o
// "Mais vendidos" diz a base que usa (a mesma do faturamento).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/tenant', () => ({
  useTituloComLoja: (base: string, mostrar = true) => (mostrar ? `${base} · Loja Teste` : base),
  SeletorAlcance: ({ onChange }: { onChange: (v: 'ativa' | 'todas') => void }) => (
    <button onClick={() => onChange('todas')}>Todas as lojas</button>
  ),
}))
let dados: unknown
vi.mock('../api', () => ({
  useDashboardGeral: () => ({ data: dados, isPending: dados === undefined, isError: false, isSuccess: dados !== undefined, refetch: vi.fn() }),
}))

import Dashboard from './Dashboard'
import { detalheFaturamento } from '../faturamento'

describe('Dashboard', () => {
  afterEach(() => {
    cleanup()
    dados = undefined
  })

  it('troca o subtítulo ao ver todas as lojas', () => {
    render(<Dashboard />)
    expect(screen.getByText('Números do dia e do período da sua loja.')).toBeTruthy()
    fireEvent.click(screen.getByText('Todas as lojas'))
    expect(screen.getByText('Números do dia e do período de todas as suas lojas.')).toBeTruthy()
    expect(screen.queryByText(/da sua loja/)).toBeNull()
  })

  it('o título diz a loja; em "Todas as lojas" volta ao título puro', () => {
    render(<Dashboard />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dashboard · Loja Teste')
    fireEvent.click(screen.getByText('Todas as lojas'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dashboard')
  })

  it('atendente (sem valores financeiros) não vê cartões vazios (joana-r12-004)', () => {
    dados = {
      resumo: {
        total_pedidos: 4, por_status: { entregue: 2 }, por_origem: { whatsapp: 1, ifood: 1, manual: 1, outro: 1 }, por_modalidade: { entrega: 1, retirada: 1 }, faturamento_realizado_centavos: null,
        faturamento_em_andamento_centavos: null, ticket_medio_centavos: null, faturamento_salao_centavos: null,
        taxa_entrega_centavos: null, faturamento_total_centavos: null, tempo_medio_entrega_minutos: null,
      },
    }
    render(<Dashboard />)
    expect(screen.queryByText(/Disponível para dono e gerente/)).toBeNull()
    expect(screen.queryByText('Faturamento realizado')).toBeNull()
    expect(screen.getByText('Pedidos')).toBeTruthy()
  })

  it('o faturamento mostra produtos, taxa de entrega e a soma (decisão 4 da revisão)', () => {
    const texto = detalheFaturamento({
      faturamento_realizado_centavos: 13100, taxa_entrega_centavos: 500, faturamento_total_centavos: 13600,
    })
    expect(texto).toContain('Taxa de entrega: R$ 5,00')
    expect(texto).toContain('Total com a taxa: R$ 136,00')
    expect(detalheFaturamento({ faturamento_realizado_centavos: 100, taxa_entrega_centavos: 0, faturamento_total_centavos: 100 }))
      .not.toContain('Taxa')
  })
})
