// patricia-r5-001: a conta fixa mostra "Repete todo mês".
// patricia-r6-p3-03: diz quando a próxima entra na lista. patricia-r6-p3-04: parar a repetição pede confirmação.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const parar = vi.fn()
const conta = (id: string, repete: boolean) => ({
  id, credor_tipo: 'fornecedor', credor_id: 'f1', credor_nome: 'Imobiliária', descricao: id === 'a' ? 'Aluguel' : 'Avulsa',
  valor_centavos: 450000, vencimento: '2027-01-05', competencia: null, status: 'a_pagar', vencida: false,
  pago_em: null, criado_em: '2026-12-15T12:00:00.000Z', repete_mensal: repete,
  proxima_vencimento: repete ? '2027-02-05' : null, proxima_aparece_em: repete ? '2027-01-06' : null,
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
  beforeEach(() => {
    // jsdom não implementa <dialog>.showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })

  afterEach(() => {
    cleanup()
    parar.mockClear()
  })

  it('marca só a conta fixa e explica quando a próxima entra na lista', () => {
    render(<PainelContas />)
    expect(screen.getAllByText('Repete todo mês')).toHaveLength(1)
    expect(screen.getAllByText(/A próxima, de .*05\/02\/2027, entra na lista em .*06\/01\/2027/)).toHaveLength(1)
  })

  it('"Parar de repetir" pede confirmação e só para depois de confirmar', () => {
    render(<PainelContas />)
    fireEvent.click(screen.getByRole('button', { name: 'Parar de repetir' }))
    expect(parar).not.toHaveBeenCalled()
    expect(screen.getByText('Parar de repetir esta conta?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(parar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Parar de repetir' }))
    const botoes = screen.getAllByRole('button', { name: 'Parar de repetir' })
    fireEvent.click(botoes[botoes.length - 1]!)
    expect(parar).toHaveBeenCalledWith({ id: 'a' }, expect.anything())
  }, 60_000)
})
