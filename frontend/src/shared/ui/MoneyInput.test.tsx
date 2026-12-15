// MoneyInput: o texto digitado em reais vira centavos ("100" vale R$ 100,00, não R$ 1,00).
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MoneyInput } from './MoneyInput'
import { avisoDeValor, centavosDeTexto } from './centavosDeTexto'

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

function Campo({ inicial = null, alto = false }: { inicial?: number | null; alto?: boolean }) {
  const [v, setV] = useState<number | null>(inicial)
  return (
    <>
      <MoneyInput value={v} onChange={setV} aria-label="valor" avisarValorAlto={alto} />
      <output data-testid="saida">{v === null ? 'nulo' : v}</output>
    </>
  )
}

afterEach(cleanup)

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

describe('MoneyInput: proteção contra erro de digitação', () => {
  it('seleciona o texto todo ao focar, para a digitação substituir o valor', async () => {
    const select = vi.spyOn(HTMLInputElement.prototype, 'select')
    render(<Campo inicial={1500} />)
    fireEvent.focus(screen.getByLabelText('valor'))
    await waitFor(() => expect(select).toHaveBeenCalled())
    select.mockRestore()
  })

  it('avisa quando o valor digitado passa de 10 vezes o anterior (R$ 15,00 virou R$ 1.514,00)', () => {
    render(<Campo inicial={1500} />)
    const campo = screen.getByLabelText('valor')
    fireEvent.focus(campo)
    fireEvent.change(campo, { target: { value: '1514' } })
    const aviso = screen.getByText(/Confira/).textContent ?? ''
    expect(aviso).toMatch(/era R\$\s15,00/)
    expect(aviso).toMatch(/R\$\s1\.514,00/)
    // Voltar ao valor normal some com o aviso.
    fireEvent.change(campo, { target: { value: '16' } })
    expect(screen.queryByText(/Confira/)).toBeNull()
  })

  it('campo de preço (avisarValorAlto): "1800" mostra o valor por extenso; "18" e "100" não avisam', () => {
    render(<Campo alto />)
    const campo = screen.getByLabelText('valor')
    fireEvent.focus(campo)
    fireEvent.change(campo, { target: { value: '1800' } })
    expect(screen.getByText(/Confira/).textContent).toMatch(/R\$\s1\.800,00/)
    expect(screen.getByTestId('saida').textContent).toBe('180000')
    fireEvent.change(campo, { target: { value: '100' } })
    expect(screen.queryByText(/Confira/)).toBeNull()
    expect(screen.getByTestId('saida').textContent).toBe('10000')
  })

  it('campo comum (aluguel, saldo): R$ 4.500,00 em campo vazio não avisa, mas o salto de 10x avisa', () => {
    render(<Campo />)
    const campo = screen.getByLabelText('valor')
    fireEvent.focus(campo)
    fireEvent.change(campo, { target: { value: '4500' } })
    expect(screen.queryByText(/Confira/)).toBeNull()
    expect(screen.getByTestId('saida').textContent).toBe('450000')
    cleanup()
    render(<Campo inicial={1500} />)
    const c2 = screen.getByLabelText('valor')
    fireEvent.focus(c2)
    fireEvent.change(c2, { target: { value: '1514' } })
    expect(screen.getByText(/Confira/)).toBeTruthy()
  })

  it('avisoDeValor: regras de borda', () => {
    expect(avisoDeValor(1500, 15000)).toMatch(/Confira/)
    expect(avisoDeValor(1500, 14999)).toBeNull()
    expect(avisoDeValor(100, 1000)).toBeNull() // 10x mas só R$ 9 a mais
    expect(avisoDeValor(null, 99_999, true)).toBeNull()
    expect(avisoDeValor(0, 100_000, true)).toMatch(/Confira/)
    expect(avisoDeValor(0, 100_000)).toBeNull()
    expect(avisoDeValor(2500, null)).toBeNull()
  })
})
