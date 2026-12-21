// patricia-r2-p3-08: o formulário fiscal explica NCM, CFOP e CSOSN/CST em português simples,
// com o nome comum antes da sigla e uma dica ao lado do campo.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const lote = vi.fn(async () => ({ aplicados: 2 }))
vi.mock('../api', () => ({
  useDefinirItensFiscaisEmLote: () => ({ isPending: false, mutateAsync: lote }),
  useFiscalConfig: () => ({ data: { configurada: true, regime: 'simples_nacional' } }),
  useItensFiscais: () => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: [
      { item_id: 'i1', nome: 'Pizza', categoria_nome: null, completo: false, ncm: null, cfop: null },
      { item_id: 'i2', nome: 'Suco', categoria_nome: null, completo: false, ncm: null, cfop: null },
    ],
  }),
  useDefinirItemFiscal: () => ({ isPending: false, mutateAsync: vi.fn() }),
}))
vi.mock('../estados', () => ({ OPCOES_ORIGEM: [{ value: '0', label: 'Nacional' }], usaCsosn: () => true }))

import { ToastProvider } from '@/shared/ui'
import { ItensFiscais } from './ItensFiscais'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

afterEach(cleanup)

describe('ItensFiscais: jargão fiscal explicado', () => {
  it('cada campo tem nome em português e uma dica ao lado', () => {
    render(
      <ToastProvider>
        <ItensFiscais />
      </ToastProvider>,
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Cadastrar' })[0]!)
    expect(screen.getByText('Código do produto (NCM)')).toBeTruthy()
    expect(screen.getByText('Tipo de venda (CFOP)')).toBeTruthy()
    expect(screen.getByText('Imposto do Simples ou MEI (CSOSN)')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sobre: Código do produto (NCM)' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sobre: Tipo de venda (CFOP)' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sobre: Imposto do Simples ou MEI (CSOSN)' })).toBeTruthy()
  })

  it('o erro de validação também usa o nome em português', () => {
    render(
      <ToastProvider>
        <ItensFiscais />
      </ToastProvider>,
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Cadastrar' })[0]!)
    fireEvent.click(screen.getByRole('button', { name: 'Salvar dados da nota' }))
    expect(screen.getByText('O código do produto (NCM) tem 8 dígitos.')).toBeTruthy()
  })

  it('aplica o mesmo dado fiscal aos itens marcados de uma vez (tema 34)', async () => {
    lote.mockClear()
    render(
      <ToastProvider>
        <ItensFiscais />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Marcar os que faltam' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar a 2 itens marcados' }))
    fireEvent.change(screen.getByPlaceholderText('00000000'), { target: { value: '19059090' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar dados da nota' }))
    await waitFor(() => expect(lote).toHaveBeenCalledTimes(1))
    expect(lote).toHaveBeenCalledWith({
      itemIds: ['i1', 'i2'],
      dados: { ncm: '19059090', cfop: '5102', origem: 0, unidade: 'UN', csosn: '102', cst: null },
    })
  })
})
