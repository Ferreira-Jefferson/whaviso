// Loja nova (sem nenhum horario): todo dia fechado precisa do botao "Abrir neste dia".
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const criarMutate = vi.fn()
vi.mock('./api', () => ({
  useCriarHorario: () => ({ mutate: criarMutate, isPending: false, variables: undefined }),
  useAtualizarHorario: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useDesativarHorario: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
}))

import { ToastProvider } from '@/shared/ui'
import { EditorHorarioAtendimento } from './EditorHorarioAtendimento'

afterEach(() => {
  cleanup()
  criarMutate.mockClear()
})

describe('EditorHorarioAtendimento', () => {
  it('loja nova: os 7 dias mostram "Abrir neste dia" e o botão cria a faixa do dia', () => {
    render(
      <ToastProvider>
        <EditorHorarioAtendimento itens={[]} />
      </ToastProvider>,
    )
    const botoes = screen.getAllByRole('button', { name: 'Abrir neste dia' })
    expect(botoes).toHaveLength(7)
    fireEvent.click(botoes[0]!)
    expect(criarMutate).toHaveBeenCalledTimes(1)
    expect(criarMutate.mock.calls[0]![0]).toMatchObject({ dia_semana: expect.any(Number), abre: '09:00', fecha: '18:00' })
  })
})
