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
vi.mock('../api', () => ({
  useDashboardGeral: () => ({ data: undefined, isPending: true, isError: false, isSuccess: false, refetch: vi.fn() }),
}))

import Dashboard from './Dashboard'

describe('Dashboard', () => {
  afterEach(cleanup)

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
})
