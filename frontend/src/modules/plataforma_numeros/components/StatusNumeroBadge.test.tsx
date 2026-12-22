// O selo só mostra o estado que a api resolveu: o front não deduz rótulo de status/verificado.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusNumeroBadge } from './StatusNumeroBadge'

describe('StatusNumeroBadge', () => {
  it('mostra o rótulo vindo da api', () => {
    render(<StatusNumeroBadge estado={{ codigo: 'pausado', rotulo: 'Número pausado', tom: 'atencao' }} />)
    expect(screen.getByText('Número pausado')).toBeTruthy()
  })
})
