import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { OpcaoComPreco } from './OpcaoComPreco'

describe('OpcaoComPreco', () => {
  it('mostra o acréscimo e avisa a escolha', () => {
    const escolher = vi.fn()
    render(<OpcaoComPreco tipo="radio" name="g" nome="Grande" precoCentavos={500} checked={false} onChange={escolher} />)
    fireEvent.click(screen.getByRole('radio', { name: /Grande/ }))
    expect(escolher).toHaveBeenCalledOnce()
    expect(screen.getByText(/\+R\$\s5,00/)).toBeTruthy()
  })

  it('não mostra preço quando o acréscimo é zero', () => {
    render(<OpcaoComPreco tipo="checkbox" nome="Sem cebola" precoCentavos={0} defaultChecked />)
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Sem cebola' }).checked).toBe(true)
    expect(screen.queryByText(/R\$/)).toBeNull()
  })
})
