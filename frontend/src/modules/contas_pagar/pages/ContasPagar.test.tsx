// Marcos r8: a tela diz que pagar uma conta não mexe no caixa do dia.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../components/PainelAcerto', () => ({ PainelAcerto: () => null }))
vi.mock('../components/PainelContas', () => ({ PainelContas: () => null }))
vi.mock('../components/PainelFornecedores', () => ({ PainelFornecedores: () => null }))

import ContasPagar from './ContasPagar'

describe('ContasPagar', () => {
  afterEach(cleanup)

  it('avisa que pagar uma conta não mexe no caixa do dia', () => {
    render(<ContasPagar />)
    expect(screen.getByText(/não mexe no caixa do dia/)).toBeTruthy()
  })
})
