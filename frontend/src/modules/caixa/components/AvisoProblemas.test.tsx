// Cida r3-005: pedido com problema some do caixa; a tela diz quantos são e quanto valem.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AvisoProblemas } from './ResumoSessao'

describe('AvisoProblemas', () => {
  afterEach(cleanup)

  it('explica o pedido com problema que ficou fora da conta', () => {
    render(<AvisoProblemas problemas={{ qtd: 1, total_centavos: 2200, pago_online_centavos: 0, sinal_pago_centavos: 0 }} />)
    expect(screen.getByText(/Pedidos com problema fora da conta: 1/)).toBeTruthy()
    expect(screen.getByText(/22,00/)).toBeTruthy()
    expect(screen.getByText(/não entra no/)).toBeTruthy()
    expect(screen.getByText(/Nada foi pago online nem como sinal/)).toBeTruthy()
  })

  it('avisa o valor já pago online, que talvez precise de devolução', () => {
    render(<AvisoProblemas problemas={{ qtd: 2, total_centavos: 3200, pago_online_centavos: 1000, sinal_pago_centavos: 0 }} />)
    expect(screen.getByText(/Já pago: .*10,00.* pagos online\. Esse valor precisa ser devolvido/)).toBeTruthy()
  })

  it('mostra o sinal já recebido da encomenda com problema (Patrícia)', () => {
    render(<AvisoProblemas problemas={{ qtd: 1, total_centavos: 15000, pago_online_centavos: 0, sinal_pago_centavos: 7500 }} />)
    expect(screen.getByText(/Já pago: .*75,00.* de sinal\. Esse valor precisa ser devolvido/)).toBeTruthy()
  })

  it('não mostra nada sem pedido com problema', () => {
    const { container } = render(<AvisoProblemas problemas={{ qtd: 0, total_centavos: 0, pago_online_centavos: 0, sinal_pago_centavos: 0 }} />)
    expect(container.innerHTML).toBe('')
  })
})
