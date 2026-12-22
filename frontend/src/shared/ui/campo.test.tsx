// Ligação entre o rótulo visível, o erro e o controle (Field, Select, DateInput, grupos).
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DateInput, Field, SegmentedControl, Select } from './index'

const opcoes = [{ value: 'a', label: 'Aberta' }]

describe('Field e controles', () => {
  it('Select: o nome é o rótulo visível e o erro fica descrito', () => {
    render(
      <Field label="Situação" erro="Escolha a situação.">
        <Select value="a" options={opcoes} onChange={() => {}} ariaLabel="Outro nome" />
      </Field>,
    )
    const select = screen.getByRole('combobox', { name: 'Situação' })
    expect(select.hasAttribute('aria-label')).toBe(false)
    expect(select.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
    expect(screen.getByLabelText('Situação')).toBe(select)
  })

  it('Select: com id próprio e <label>, sem Field', () => {
    render(
      <>
        <label htmlFor="ordem">Ordem</label>
        <Select id="ordem" value="a" options={opcoes} onChange={() => {}} />
      </>,
    )
    expect(screen.getByLabelText('Ordem').tagName).toBe('SELECT')
  })

  it('DateInput: o rótulo e o erro vão no campo visível', () => {
    render(
      <Field label="Vencimento" erro="Data inválida.">
        <DateInput value="" onChange={() => {}} />
      </Field>,
    )
    const campo = screen.getByRole('textbox', { name: 'Vencimento' })
    expect(campo.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
  })

  it('grupo: vira fieldset nomeado só pelo rótulo, e o SegmentedControl usa o mesmo nome', () => {
    render(
      <Field grupo label="Credor" dica="Quem recebe." erro="Escolha um credor.">
        <SegmentedControl ariaLabel="Tipo de credor" value="a" options={opcoes} onChange={() => {}} />
      </Field>,
    )
    const grupo = screen.getByRole('group', { name: 'Credor' })
    expect(grupo.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
    expect(screen.getByRole('radiogroup', { name: 'Credor' })).toBeTruthy()
  })
})
