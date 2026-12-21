// Pedido cancelado com Pix ou sinal pago vira uma linha "A devolver" no caixa (decisão 1 da revisão).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ADevolver } from './ResumoSessao'

describe('ADevolver', () => {
  afterEach(cleanup)

  it('não aparece sem valor a devolver', () => {
    const { container } = render(<ADevolver aDevolver={{ qtd: 0, total_centavos: 0 }} />)
    expect(container.textContent).toBe('')
  })

  it('mostra o total e a quantidade de pedidos cancelados', () => {
    render(<ADevolver aDevolver={{ qtd: 2, total_centavos: 4500 }} />)
    expect(screen.getByText(/A devolver: R\$\s*45,00/)).toBeTruthy()
    expect(screen.getByText(/2 pedidos cancelados já tinham/)).toBeTruthy()
  })
})
