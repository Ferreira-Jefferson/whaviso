// helena-r15-001: o "Executar" de cada linha não dizia de qual suite era.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const suites = [
  { id: 'a', nome: 'Saudação', tipo: 'regra', familia: 'fluxo', descricao: null, ativo: true, criado_em: '', atualizado_em: '' },
  { id: 'b', nome: 'Pagamento', tipo: 'regra', familia: 'fluxo', descricao: null, ativo: true, criado_em: '', atualizado_em: '' },
]
vi.mock('../api', () => ({
  useSuites: () => ({ isPending: false, isError: false, isSuccess: true, data: suites, refetch: vi.fn() }),
  useAtualizarSuite: () => ({ mutate: vi.fn() }),
}))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import { PainelSuites } from './PainelSuites'

afterEach(cleanup)

describe('PainelSuites', () => {
  it('o botão Executar diz a suite no nome acessível', () => {
    render(<PainelSuites aoAbrirCasos={vi.fn()} aoExecutar={vi.fn()} />)
    expect(screen.getAllByRole('button', { name: 'Executar Saudação' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Executar Pagamento' }).length).toBeGreaterThan(0)
  })
})
