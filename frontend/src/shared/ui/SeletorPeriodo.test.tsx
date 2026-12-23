import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SeletorPeriodo } from './SeletorPeriodo'

afterEach(cleanup)

const OPCOES = [
  { dias: 7, rotulo: '7 dias' },
  { dias: 30, rotulo: '30 dias' },
]

describe('SeletorPeriodo', () => {
  it('marca o período atual e devolve o número de dias', () => {
    const onChange = vi.fn()
    render(<SeletorPeriodo dias={30} onChange={onChange} opcoes={OPCOES} />)
    expect(screen.getByRole('radio', { name: '30 dias' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: '7 dias' }))
    expect(onChange).toHaveBeenCalledWith(7)
  })
})
