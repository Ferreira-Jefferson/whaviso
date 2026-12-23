import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StatCard } from './StatCard'

afterEach(cleanup)

describe('StatCard', () => {
  it('formata centavos quando não recebe valor', () => {
    render(<StatCard rotulo="Faturado" centavos={1234} />)
    expect(screen.getByText(/12,34/)).toBeTruthy()
  })

  it('valor null mostra traço e explica, no lugar do detalhe', () => {
    render(<StatCard rotulo="Margem" valor={null} detalhe="3 pedidos" />)
    expect(screen.getByText('-')).toBeTruthy()
    expect(screen.getByText('Disponível para dono e gerente.')).toBeTruthy()
    expect(screen.queryByText('3 pedidos')).toBeNull()
  })

  it('valorTexto mostra a frase no tamanho de texto, não no de número', () => {
    render(<StatCard rotulo="Lucro" valor="sem custo cadastrado" valorTexto />)
    expect(screen.getByText('sem custo cadastrado').className).toContain('text-base')
    expect(screen.getByText('sem custo cadastrado').className).not.toContain('text-2xl')
  })

  it('carregando esconde o valor', () => {
    render(<StatCard rotulo="Pedidos" valor="7" carregando />)
    expect(screen.queryByText('7')).toBeNull()
  })

  it('compacto mostra ícone, rótulo e valor', () => {
    render(<StatCard compacto rotulo="Pedidos" valor="7" icone={<svg data-testid="icone" />} />)
    expect(screen.getByText('Pedidos')).toBeTruthy()
    expect(screen.getByText('7')).toBeTruthy()
    expect(screen.getByTestId('icone')).toBeTruthy()
  })
})
