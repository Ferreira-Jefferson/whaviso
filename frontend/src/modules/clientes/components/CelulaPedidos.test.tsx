import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { CelulaPedidos } from './CelulaPedidos'

describe('CelulaPedidos', () => {
  afterEach(cleanup)

  it('cliente sem pedido mostra "Sem pedido" em vez de 0', () => {
    render(<CelulaPedidos total={0} />)
    expect(screen.getByText('Sem pedido')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('cliente com pedidos mostra o número', () => {
    render(<CelulaPedidos total={3} />)
    expect(screen.getByText('3')).toBeTruthy()
  })
})
