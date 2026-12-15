// patricia-r5-001: a conta fixa mostra "Repete todo mês" e deixa parar a repetição com um clique.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const parar = vi.fn()
const conta = (id: string, repete: boolean) => ({
  id, credor_tipo: 'fornecedor', credor_id: 'f1', credor_nome: 'Imobiliária', descricao: id === 'a' ? 'Aluguel' : 'Avulsa',
  valor_centavos: 450000, vencimento: '2027-01-05', competencia: null, status: 'a_pagar', vencida: false,
  pago_em: null, criado_em: '2026-12-15T12:00:00.000Z', repete_mensal: repete,
})
vi.mock('../api', () => ({
  useContas: () => ({ isPending: false, isError: false, isSuccess: true, data: { itens: [conta('a', true), conta('b', false)] }, refetch: vi.fn() }),
  usePagarConta: () => ({ mutate: vi.fn(), isPending: false }),
  usePararRepeticao: () => ({ mutate: parar, isPending: false }),
}))
vi.mock('./NovaContaDialog', () => ({ NovaContaDialog: () => null }))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import { PainelContas } from './PainelContas'

describe('PainelContas', () => {
  afterEach(cleanup)

  it('marca só a conta fixa e para a repetição pelo botão', () => {
    render(<PainelContas />)
    expect(screen.getAllByText('Repete todo mês')).toHaveLength(1)
    const botoes = screen.getAllByRole('button', { name: 'Parar de repetir' })
    expect(botoes).toHaveLength(1)
    fireEvent.click(botoes[0]!)
    expect(parar).toHaveBeenCalledWith({ id: 'a' }, expect.anything())
  })
})
