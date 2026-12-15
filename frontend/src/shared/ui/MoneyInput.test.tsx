// MoneyInput: o texto digitado em reais vira centavos ("100" vale R$ 100,00, não R$ 1,00).
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MoneyInput } from './MoneyInput'
import { centavosDeTexto } from './centavosDeTexto'

describe('centavosDeTexto', () => {
  it.each([
    ['100', 10000],
    ['0', 0],
    ['12,5', 1250],
    ['12,50', 1250],
    ['0,05', 5],
    ['1.234,56', 123456],
    ['1.000', 100000],
    ['12.50', 1250],
    ['007', 700],
    [',50', 50],
  ])('"%s" vale %i centavos', (texto, esperado) => {
    expect(centavosDeTexto(texto)).toBe(esperado)
  })

  it('devolve null quando não há dígito', () => {
    expect(centavosDeTexto('')).toBeNull()
    expect(centavosDeTexto('R$ ')).toBeNull()
  })
})

function Campo() {
  const [v, setV] = useState<number | null>(null)
  return (
    <>
      <MoneyInput value={v} onChange={setV} aria-label="valor" />
      <output data-testid="saida">{v === null ? 'nulo' : v}</output>
    </>
  )
}

describe('MoneyInput', () => {
  it('digitar 100 emite 10000 centavos e formata ao sair do campo', () => {
    render(<Campo />)
    const campo = screen.getByLabelText('valor') as HTMLInputElement
    fireEvent.focus(campo)
    fireEvent.change(campo, { target: { value: '100' } })
    expect(screen.getByTestId('saida').textContent).toBe('10000')
    expect(campo.value).toBe('100')
    fireEvent.blur(campo)
    expect(campo.value.replace(/\s/g, ' ')).toMatch(/100,00/)
  })

  it('aceita centavos com vírgula', () => {
    render(<Campo />)
    const campo = screen.getByLabelText('valor') as HTMLInputElement
    fireEvent.focus(campo)
    fireEvent.change(campo, { target: { value: '12,5' } })
    expect(screen.getByTestId('saida').textContent).toBe('1250')
  })
})
