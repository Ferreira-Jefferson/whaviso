// diego-r12-005: o resumo avisa dos pedidos sem forma de pagamento, fora do total recebido.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ResumoSessao } from './ResumoSessao'
import { relatorioMock } from './relatorio_mock'

describe('Sem forma de pagamento informada', () => {
  afterEach(cleanup)

  it('mostra a contagem, o valor e que fica fora do recebido', () => {
    render(<ResumoSessao relatorio={relatorioMock({ sem_forma_informada: { qtd: 1, total_centavos: 3000 } })} />)
    expect(screen.getByText(/Sem forma de pagamento informada: 1 \(R\$\s*30,00\)/)).toBeTruthy()
    expect(screen.getByText(/fora do total recebido/)).toBeTruthy()
  })

  it('sem pedido assim, não mostra o aviso', () => {
    render(<ResumoSessao relatorio={relatorioMock()} />)
    expect(screen.queryByText(/Sem forma de pagamento informada/)).toBeNull()
  })
})
