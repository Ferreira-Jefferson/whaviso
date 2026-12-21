// patricia-r5-001: a conta fixa mostra "Repete todo mês".
// patricia-r6-p3-03: diz quando a próxima entra na lista. patricia-r6-p3-04: parar a repetição pede confirmação.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const parar = vi.fn()
const pagarMutate = vi.fn()
const caixa = { aberto: false }
const conta = (id: string, repete: boolean, per: 'mensal' | 'quinzenal' = 'mensal') => ({
  id, credor_tipo: 'fornecedor', credor_id: 'f1', credor_nome: 'Imobiliária', descricao: id === 'a' ? 'Aluguel' : 'Avulsa',
  valor_centavos: 450000, vencimento: '2027-01-05', competencia: null, status: 'a_pagar', vencida: false,
  pago_em: null, criado_em: '2026-12-15T12:00:00.000Z', repete_mensal: repete && per === 'mensal', repete: repete ? per : null,
  proxima_vencimento: repete ? '2027-02-05' : null, proxima_aparece_em: repete ? '2027-01-06' : null,
})
// Gás já pago: some da lista "A pagar", mas a próxima ainda não entrou (patricia-l7-aviso-proxima).
const gasPago = {
  ...conta('g', true), credor_nome: 'Gás Center', descricao: 'Gás', vencimento: '2026-12-20', status: 'pago', pago_em: '2026-12-16T12:00:00.000Z',
  proxima_vencimento: '2027-01-20', proxima_aparece_em: '2026-12-21',
}
const boletoQuinzenal = {
  ...conta('q', true, 'quinzenal'), credor_nome: 'Chocolates SA', descricao: 'Boleto do chocolate',
  vencimento: '2027-01-10', proxima_vencimento: '2027-01-25', proxima_aparece_em: '2027-01-10',
}
vi.mock('../api', () => ({
  useContas: (f: { status?: string }) => ({
    isPending: false, isError: false, isSuccess: true, refetch: vi.fn(),
    data: { itens: f.status === 'pago' ? [gasPago] : [conta('a', true), conta('b', false), boletoQuinzenal] },
  }),
  usePagarConta: () => ({ mutate: pagarMutate, isPending: false }),
  useCaixaAberto: () => ({ data: caixa.aberto }),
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
    pagarMutate.mockClear()
  })

  it('marca só a conta fixa e explica quando a próxima entra na lista', () => {
    render(<PainelContas />)
    expect(screen.getAllByText('Repete todo mês')).toHaveLength(1)
    expect(screen.getAllByText(/A próxima, de .*05\/02\/2027, entra na lista em .*06\/01\/2027/)).toHaveLength(1)
  })

  it('conta quinzenal mostra "Repete a cada 15 dias", o aviso de 15 dias e o Parar de repetir (patricia-l8)', () => {
    render(<PainelContas />)
    expect(screen.getAllByText('Repete a cada 15 dias')).toHaveLength(1)
    expect(screen.getAllByText(/A próxima, de .*25\/01\/2027, entra na lista em .*10\/01\/2027 \(15 dias antes/)).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Parar de repetir' })).toHaveLength(2)
  })

  it('em "A pagar" avisa quando entra a próxima de uma fixa já paga (patricia-l7)', () => {
    render(<PainelContas />)
    const aviso = screen.getByRole('note', { name: 'Contas fixas que ainda vão entrar' })
    expect(aviso.textContent).toContain('Gás Center')
    expect(aviso.textContent).toMatch(/20\/01\/2027, entra em .*21\/12\/2026/)
  })

  it('"Parar de repetir" pede confirmação e só para depois de confirmar', () => {
    render(<PainelContas />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Parar de repetir' })[0]!)
    expect(parar).not.toHaveBeenCalled()
    expect(screen.getByText('Parar de repetir esta conta?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(parar).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: 'Parar de repetir' })[0]!)
    const botoes = screen.getAllByRole('button', { name: 'Parar de repetir' })
    fireEvent.click(botoes[botoes.length - 1]!)
    expect(parar).toHaveBeenCalledWith({ id: 'a' }, expect.anything())
  }, 60_000)

  it('com o caixa fechado: o diálogo explica que precisa abrir o caixa e não oferece "Saiu do caixa" (tema 33)', () => {
    caixa.aberto = false
    render(<PainelContas />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Marcar como pago' })[0]!)
    expect(screen.getByText('Marcar como pago?')).toBeTruthy()
    expect(screen.getByText(/O caixa está fechado\. Para pagar com o dinheiro do caixa, abra o caixa antes/)).toBeTruthy()
    expect(screen.queryByLabelText(/Saiu do caixa/)).toBeNull()
  })

  it('com o caixa aberto: "Saiu do caixa" vai junto no pagamento, numa ação só (tema 33)', () => {
    caixa.aberto = true
    render(<PainelContas />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Marcar como pago' })[0]!)
    fireEvent.click(screen.getByLabelText(/Saiu do caixa/))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }))
    expect(pagarMutate).toHaveBeenCalledWith({ id: 'a', valorCentavos: 450000, saiuDoCaixa: true }, expect.anything())
  })

  it('com o caixa aberto e sem marcar: paga sem mexer no caixa', () => {
    caixa.aberto = true
    render(<PainelContas />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Marcar como pago' })[0]!)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }))
    expect(pagarMutate).toHaveBeenCalledWith({ id: 'a', valorCentavos: 450000, saiuDoCaixa: false }, expect.anything())
  })
})
