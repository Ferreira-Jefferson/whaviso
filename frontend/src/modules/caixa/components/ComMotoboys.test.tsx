// diego-r12-002: o resumo do caixa mostra o dinheiro com motoboys e as corridas na rua.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ResumoSessao } from './ResumoSessao'
import { relatorioMock } from './relatorio_mock'

describe('Com motoboys', () => {
  afterEach(cleanup)

  it('mostra o dinheiro das entregas e a corrida na rua', () => {
    render(<ResumoSessao relatorio={relatorioMock({
      com_motoboys: { entregas_qtd: 2, dinheiro_entregue_centavos: 6400, na_rua_corridas_qtd: 1, na_rua_dinheiro_centavos: 3000 },
    })} />)
    expect(screen.getByText('Com motoboys')).toBeTruthy()
    expect(screen.getByText(/Dinheiro de 2 entregas feitas por motoboy:\s*R\$\s*64,00/)).toBeTruthy()
    expect(screen.getByText(/Ainda na rua: 1 corrida, com\s*R\$\s*30,00 em dinheiro/)).toBeTruthy()
  })

  it('sem motoboy, não mostra o bloco', () => {
    render(<ResumoSessao relatorio={relatorioMock()} />)
    expect(screen.queryByText('Com motoboys')).toBeNull()
  })
})
