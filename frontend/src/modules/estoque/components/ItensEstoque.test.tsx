// marcos-r8v-14: tela de estoque por item. Liga o controle, fixa a contagem e manda ao PATCH da api.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const definir = vi.fn()
const itens = [
  { id: 'i-1', nome: 'Brownie', categoria_id: 'c-1', controla_estoque: false, quantidade_disponivel: null, ativo: true, atualizado_em: '2026-12-16T12:00:00.000Z' },
  { id: 'i-2', nome: 'Torta', categoria_id: 'c-1', controla_estoque: true, quantidade_disponivel: 2, ativo: true, atualizado_em: '2026-12-16T12:00:00.000Z' },
]

vi.mock('../api', () => ({
  useItensEstoque: () => ({ isPending: false, isError: false, data: itens }),
  useDefinirControleItem: () => ({ mutate: definir, isPending: false }),
}))

import { ItensEstoque } from './ItensEstoque'

afterEach(() => {
  cleanup()
  definir.mockClear()
})

describe('ItensEstoque', () => {
  it('explica o controle em linguagem da loja, sem jargão de api', () => {
    render(<ItensEstoque />)
    expect(document.body.textContent).not.toMatch(/\bapi\b/i)
    expect(document.body.textContent).toContain('o sistema não aceita pedido acima do saldo')
  })

  it('lista os itens e mostra a contagem só de quem tem controle', () => {
    render(<ItensEstoque />)
    expect(screen.getByText('Brownie')).toBeTruthy()
    expect(screen.getByText('Torta')).toBeTruthy()
    expect(screen.queryByLabelText('Unidades em estoque de Brownie')).toBeNull()
    expect((screen.getByLabelText('Unidades em estoque de Torta') as HTMLInputElement).value).toBe('2')
  })

  it('ligar o controle manda controla_estoque true para o item', () => {
    render(<ItensEstoque />)
    fireEvent.click(screen.getByRole('switch', { name: 'Controlar estoque de Brownie' }))
    expect(definir.mock.calls[0]![0]).toEqual({ id: 'i-1', controla_estoque: true })
  })

  it('salvar envia a contagem; vazio vira sem limite e texto inválido não envia', () => {
    render(<ItensEstoque />)
    const campo = screen.getByLabelText('Unidades em estoque de Torta')
    fireEvent.change(campo, { target: { value: '7' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar estoque de Torta' }))
    expect(definir.mock.calls[0]![0]).toEqual({ id: 'i-2', controla_estoque: true, quantidade_disponivel: 7 })

    fireEvent.change(campo, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar estoque de Torta' }))
    expect(definir.mock.calls[1]![0]).toEqual({ id: 'i-2', controla_estoque: true, quantidade_disponivel: null })

    fireEvent.change(campo, { target: { value: '2,5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar estoque de Torta' }))
    expect(definir).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('alert').textContent).toMatch(/número inteiro/)
  })
})
