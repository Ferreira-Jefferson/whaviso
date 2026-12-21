// joana-r12-002 e 003: sem caixa aberto, a tela mostra o último caixa fechado e um só "Abrir caixa".
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { relatorioMock } from '../components/relatorio_mock'

const mutacao = { mutate: vi.fn(), isPending: false }

vi.mock('../api', () => ({
  useSessaoAberta: () => ({ isPending: false, isError: false, isSuccess: true, data: { caixa: null }, refetch: vi.fn() }),
  useUltimoFechado: () => ({ isSuccess: true, data: { caixa: { id: '11111111-1111-4111-8111-111111111111' } } }),
  useRelatorioCaixa: (id: string | null | undefined) =>
    id ? { isPending: false, isError: false, isSuccess: true, data: relatorioMock(), refetch: vi.fn() }
      : { isPending: false, isError: false, isSuccess: false, data: undefined, refetch: vi.fn() },
  useAbrirCaixa: () => mutacao, useRegistrarMovimento: () => mutacao, useFecharCaixa: () => mutacao,
  useIncluirAnteriores: () => mutacao,
  useFiado: () => ({ isPending: false, isError: false, isSuccess: true, refetch: vi.fn(), data: { itens: [], total_centavos: 0 } }),
  useMarcarFiado: () => mutacao,
  useFiadoCandidatos: () => ({ isPending: false, isError: false, isSuccess: true, data: { itens: [] }, refetch: vi.fn() }),
}))
vi.mock('@/shared/fiado/api', () => ({ useBaixaFiado: () => mutacao }))
vi.mock('@/shared/tenant', () => ({ useLojaAtiva: () => ({ nome: 'Loja Teste' }) }))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import Caixa from './Caixa'

describe('Caixa sem caixa aberto', () => {
  afterEach(cleanup)
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }

  it('mostra o último caixa fechado com a conferência', () => {
    render(<Caixa />)
    expect(screen.getByRole('heading', { name: 'Último caixa fechado' })).toBeTruthy()
    expect(screen.getByText('Conferência do caixa')).toBeTruthy()
  })

  it('tem um só botão Abrir caixa (joana-r12-003)', () => {
    render(<Caixa />)
    expect(screen.getAllByRole('button', { name: /Abrir caixa/ })).toHaveLength(1)
  })
})
