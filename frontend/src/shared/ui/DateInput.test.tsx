// DateInput: a data pode ser digitada (dd/mm/aaaa), além de escolhida no calendário.
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DateInput, isoParaTexto, mascararData, textoParaIso } from './DateInput'

function Controlado({ inicial = '' }: { inicial?: string }) {
  const [v, setV] = useState(inicial)
  return (
    <>
      <DateInput aria-label="Vencimento" value={v} onChange={(e) => setV(e.target.value)} />
      <output data-testid="valor">{v}</output>
    </>
  )
}

describe('DateInput digitável', () => {
  it('helpers: máscara, validação e formatação', () => {
    expect(mascararData('05102026')).toBe('05/10/2026')
    expect(mascararData('0510')).toBe('05/10')
    expect(mascararData('ab1c')).toBe('1')
    expect(textoParaIso('05/10/2026')).toBe('2026-10-05')
    expect(textoParaIso('31/02/2026')).toBeNull()
    expect(textoParaIso('05/10/26')).toBeNull()
    expect(isoParaTexto('2026-10-05')).toBe('05/10/2026')
    expect(isoParaTexto('')).toBe('')
  })

  it('digitar 05102026 entrega 2026-10-05 ao pai', () => {
    render(<Controlado />)
    const campo = screen.getByRole('textbox', { name: 'Vencimento' })
    fireEvent.change(campo, { target: { value: '05102026' } })
    expect((campo as HTMLInputElement).value).toBe('05/10/2026')
    expect(screen.getByTestId('valor').textContent).toBe('2026-10-05')
  })

  it('data incompleta ou inexistente zera o valor', () => {
    render(<Controlado inicial="2026-10-05" />)
    const campo = screen.getByRole('textbox', { name: 'Vencimento' })
    expect((campo as HTMLInputElement).value).toBe('05/10/2026')
    fireEvent.change(campo, { target: { value: '31/02/2026' } })
    expect(screen.getByTestId('valor').textContent).toBe('')
    fireEvent.change(campo, { target: { value: '' } })
    expect(screen.getByTestId('valor').textContent).toBe('')
  })

  it('o calendário continua disponível pelo botão', () => {
    render(<Controlado />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir calendário' }))
    expect(screen.getByRole('dialog', { name: 'Escolher data' })).toBeTruthy()
  })
})
