import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CaixaMarcar } from './CaixaMarcar'
import { Field } from './Field'

afterEach(cleanup)

describe('CaixaMarcar', () => {
  it('o rótulo é o nome e a dica é a descrição', () => {
    const onChange = vi.fn()
    render(<CaixaMarcar rotulo="Entrega grátis" dica="Só no balcão" onChange={onChange} />)
    const caixa = screen.getByRole('checkbox', { name: 'Entrega grátis' })
    expect(caixa.getAttribute('aria-describedby')).toBe(screen.getByText('Só no balcão').id)
    fireEvent.click(screen.getByText('Entrega grátis'))
    expect(onChange).toHaveBeenCalled()
  })

  it('mostra o erro e marca a caixa como inválida', () => {
    render(<CaixaMarcar rotulo="Aceito" erro="Marque para continuar." />)
    const caixa = screen.getByRole('checkbox', { name: 'Aceito' })
    expect(caixa.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByRole('alert').textContent).toBe('Marque para continuar.')
    expect(caixa.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
  })

  it('recebe o register() do react-hook-form', () => {
    const enviado = vi.fn()
    function Formulario() {
      const { register, handleSubmit } = useForm({ defaultValues: { ativo: false } })
      return (
        <form onSubmit={handleSubmit((v) => enviado(v))}>
          <CaixaMarcar rotulo="Ativo" {...register('ativo')} />
          <button type="submit">Salvar</button>
        </form>
      )
    }
    render(<Formulario />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ativo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    return vi.waitFor(() => expect(enviado).toHaveBeenCalledWith({ ativo: true }))
  })

  it('sem rótulo próprio, pega o nome do Field', () => {
    render(
      <Field label="Cobrar taxa">
        <CaixaMarcar />
      </Field>,
    )
    expect(screen.getByRole('checkbox', { name: 'Cobrar taxa' })).toBeTruthy()
  })
})
