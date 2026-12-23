import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Contador } from './Contador'

afterEach(cleanup)

describe('Contador', () => {
  it('mostra o número como valor do termo, com a cor pedida', () => {
    render(<dl><Contador valor={12} rotulo="abertas" cor="text-folha" /></dl>)
    expect(screen.getByRole('definition').textContent).toBe('12')
    expect(screen.getByRole('definition').className).toContain('text-folha')
    expect(screen.getByRole('term').textContent).toBe('abertas')
  })

  it('alerta pinta o número de barro', () => {
    render(<dl><Contador valor={3} rotulo="atrasados" denso alerta /></dl>)
    expect(screen.getByRole('definition').className).toContain('text-barro')
  })
})
