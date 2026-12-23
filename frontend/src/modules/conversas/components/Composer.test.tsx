import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Composer } from './Composer'

const nada = () => {}
const campo = () => screen.getByRole('textbox', { name: 'Mensagem para o cliente' }) as HTMLTextAreaElement

describe('Composer', () => {
  it('mantém o rascunho quando o bloqueio aparece e some', () => {
    const { rerender } = render(<Composer aoEnviar={nada} enviando={false} bloqueio={null} />)
    fireEvent.change(campo(), { target: { value: 'já separei o seu pedido' } })

    rerender(<Composer aoEnviar={nada} enviando={false} bloqueio="Esta conversa está com outro atendente." />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByText('Esta conversa está com outro atendente.')).toBeTruthy()

    rerender(<Composer aoEnviar={nada} enviando={false} bloqueio={null} />)
    expect(campo().value).toBe('já separei o seu pedido')
  })

  it('não leva o rascunho de uma conversa para outra', () => {
    // A página troca de conversa com `key={id}`: o campo nasce de novo.
    const { rerender } = render(<Composer key="c1" aoEnviar={nada} enviando={false} bloqueio={null} />)
    fireEvent.change(campo(), { target: { value: 'só para o primeiro' } })

    rerender(<Composer key="c2" aoEnviar={nada} enviando={false} bloqueio={null} />)
    expect(campo().value).toBe('')
  })
})
