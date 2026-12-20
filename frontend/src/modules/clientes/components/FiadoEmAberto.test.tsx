import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { FiadoEmAberto } from './FiadoEmAberto'

describe('FiadoEmAberto', () => {
  afterEach(cleanup)

  it('mostra o valor em reais quando há fiado', () => {
    render(<FiadoEmAberto centavos={2400} />)
    expect(screen.getByText('Fiado em aberto')).toBeTruthy()
    expect(document.body.textContent).toContain('24,00')
  })

  it('sem fiado diz que não há nada a pagar', () => {
    render(<FiadoEmAberto centavos={0} />)
    expect(screen.getByText('Nada a pagar')).toBeTruthy()
  })
})
