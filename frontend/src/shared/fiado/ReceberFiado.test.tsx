// Ficha do cliente: "Receber fiado" abre a mesma baixa do caixa (BaixaFiadoDialog).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mutate = vi.fn()
let itens: Array<{ pedido_id: string; codigo: string; cliente_id: string; cliente_nome: string; total_centavos: number; fiado_em: string }> = []

vi.mock('./api', () => ({
  useFiadoDoCliente: () => ({ data: { itens, total_centavos: itens.reduce((s, i) => s + i.total_centavos, 0) } }),
  useBaixaFiado: () => ({ mutate, isPending: false }),
}))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import { ReceberFiado } from './ReceberFiado'

const divida = (n: number) => ({
  pedido_id: `p${n}`, codigo: `261215-00${n}`, cliente_id: 'c1', cliente_nome: 'Dona Lourdes',
  total_centavos: 1000 * n, fiado_em: '2026-12-15T15:00:00.000Z',
})

describe('ReceberFiado', () => {
  afterEach(() => { cleanup(); mutate.mockReset() })
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }

  it('sem fiado em aberto não mostra o botão', () => {
    itens = []
    render(<ReceberFiado clienteId="c1" temFiado={false} />)
    expect(screen.queryByRole('button', { name: 'Receber fiado' })).toBeNull()
  })

  it('com uma dívida abre a baixa direto e envia a forma escolhida', () => {
    itens = [divida(1)]
    render(<ReceberFiado clienteId="c1" temFiado />)
    fireEvent.click(screen.getByRole('button', { name: 'Receber fiado' }))
    expect(screen.getByText(/Dona Lourdes pagou o pedido 261215-001/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar baixa' }))
    expect(mutate).toHaveBeenCalledWith({ pedidoId: 'p1', forma: 'dinheiro' }, expect.anything())
  })

  it('com várias dívidas pergunta qual pedido o cliente pagou', () => {
    itens = [divida(1), divida(2)]
    render(<ReceberFiado clienteId="c1" temFiado />)
    fireEvent.click(screen.getByRole('button', { name: 'Receber fiado' }))
    expect(screen.getByText('Qual pedido o cliente pagou?')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'Dar baixa' })[1]!)
    expect(screen.getByText(/pagou o pedido 261215-002/)).toBeTruthy()
  })
})
