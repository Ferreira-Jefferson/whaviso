// Loja nova (sem nenhum horario): todo dia fechado precisa do botao "Abrir neste dia".
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const criarMutate = vi.fn()
const atualizarAsync = vi.fn(async () => ({}))
vi.mock('./api', () => ({
  useCriarHorario: () => ({ mutate: criarMutate, isPending: false, variables: undefined }),
  useAtualizarHorario: () => ({ mutate: vi.fn(), mutateAsync: atualizarAsync, isPending: false, variables: undefined }),
  useDesativarHorario: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
}))

import { ApiError } from '@/shared/api_client'
import { ToastProvider } from '@/shared/ui'
import { EditorHorarioAtendimento } from './EditorHorarioAtendimento'
import type { Horario } from './api'

const faixa = {
  id: '11111111-1111-4111-8111-111111111111',
  dia_semana: 6,
  abre: '09:00',
  fecha: '23:30',
  ativo: true,
  criado_em: '2026-01-01T00:00:00.000Z',
} as Horario

function montar() {
  return render(
    <ToastProvider>
      <EditorHorarioAtendimento itens={[faixa]} />
    </ToastProvider>,
  )
}

afterEach(() => {
  cleanup()
  criarMutate.mockClear()
  atualizarAsync.mockClear()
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
    // Só abre a escolha do horário: nada é gravado até a dona confirmar.
    expect(criarMutate).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar horário' }))
    expect(criarMutate).toHaveBeenCalledTimes(1)
    expect(criarMutate.mock.calls[0]![0]).toMatchObject({ dia_semana: expect.any(Number), abre: '09:00', fecha: '18:00' })
  })

  it('salva sozinho sem perder o foco, avisa "Salvo" e atualiza o rótulo de remover', async () => {
    montar()
    fireEvent.change(screen.getByLabelText('Sábado: abre'), { target: { value: '18:00' } })
    expect(screen.getByLabelText(/Remover período 18:00 às 23:30/)).toBeTruthy()
    await waitFor(
      () => expect(atualizarAsync).toHaveBeenCalledWith({ id: faixa.id, body: { abre: '18:00', fecha: '23:30' } }),
      { timeout: 3000 },
    )
    await waitFor(() => expect(screen.getByText(/^Salvo:/)).toBeTruthy())
  })

  it('grava o que ficou pendente ao fechar a tela', () => {
    const { unmount } = montar()
    fireEvent.change(screen.getByLabelText('Sábado: fecha'), { target: { value: '22:00' } })
    unmount()
    expect(atualizarAsync).toHaveBeenCalledWith({ id: faixa.id, body: { abre: '09:00', fecha: '22:00' } })
  })

  it('"Mais um período" nasce depois do fim do anterior, sem sobrepor', () => {
    render(
      <ToastProvider>
        <EditorHorarioAtendimento itens={[{ ...faixa, dia_semana: 1, abre: '11:00', fecha: '15:00' }]} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Mais um período' }))
    expect(criarMutate.mock.calls[0]![0]).toEqual({ dia_semana: 1, abre: '18:00', fecha: '21:00' })
  })

  it('sobreposição ao adicionar vira aviso fixo em português na tela', async () => {
    render(
      <ToastProvider>
        <EditorHorarioAtendimento itens={[{ ...faixa, dia_semana: 1, abre: '11:00', fecha: '15:00' }]} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Mais um período' }))
    const opcoes = criarMutate.mock.calls[0]![1] as { onError: (e: unknown) => void }
    opcoes.onError(new ApiError('horario_sobreposto', 'x', 422))
    await waitFor(() => expect(screen.getAllByText(/se sobrepõe a outro período/).length).toBeGreaterThan(0))
    expect(screen.getAllByRole('alert').some((el) => /se sobrepõe/.test(el.textContent ?? ''))).toBe(true)
  })

  it('o aviso fixo de sobreposição some depois que o dono corrige e o horário é salvo', async () => {
    render(
      <ToastProvider>
        <EditorHorarioAtendimento itens={[{ ...faixa, dia_semana: 1, abre: '11:00', fecha: '15:00' }]} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Mais um período' }))
    const opcoes = criarMutate.mock.calls[0]![1] as { onError: (e: unknown) => void }
    opcoes.onError(new ApiError('horario_sobreposto', 'x', 422))
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0))
    fireEvent.change(screen.getByLabelText(/: fecha$/), { target: { value: '16:00' } })
    fireEvent.blur(screen.getByLabelText(/: fecha$/))
    await waitFor(() => expect(screen.getByText(/^Salvo:/)).toBeTruthy())
    expect(screen.queryAllByRole('alert').filter((el) => /se sobrepõe/.test(el.textContent ?? ''))).toHaveLength(0)
  })

  it('desfazer uma edição que deu "Não salvo" mostra "Salvo" no período corrigido (kenji-r12-003)', async () => {
    atualizarAsync.mockRejectedValueOnce(new ApiError('horario_sobreposto', 'sobrepõe', 422))
    montar()
    const fecha = screen.getByLabelText('Sábado: fecha')
    fireEvent.change(fecha, { target: { value: '23:45' } })
    fireEvent.blur(fecha)
    await waitFor(() => expect(screen.getByText(/Não salvo/)).toBeTruthy())
    fireEvent.change(fecha, { target: { value: '23:30' } })
    fireEvent.blur(fecha)
    await waitFor(() => expect(screen.getByText('Salvo: 09:00 às 23:30')).toBeTruthy())
    expect(screen.queryByText(/Não salvo/)).toBeNull()
  })

  it('confirmar horário de dia novo mostra "Salvo" na faixa criada (cida-r11-002)', async () => {
    const { rerender } = render(
      <ToastProvider>
        <EditorHorarioAtendimento itens={[]} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Abrir neste dia' })[0]!)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar horário' }))
    const opcoes = criarMutate.mock.calls[0]![1] as { onSuccess: (c: unknown) => void }
    const criada = { ...faixa, id: 'novo-id', dia_semana: 1, abre: '09:00', fecha: '18:00' }
    act(() => opcoes.onSuccess(criada))
    rerender(
      <ToastProvider>
        <EditorHorarioAtendimento itens={[criada]} />
      </ToastProvider>,
    )
    await waitFor(() => expect(screen.getByText('Salvo: 09:00 às 18:00')).toBeTruthy())
  })

  it('erro atrasado de "Mais um período" não reaparece depois que o dono salvou o dia (kenji-r11-003)', async () => {
    render(
      <ToastProvider>
        <EditorHorarioAtendimento itens={[{ ...faixa, dia_semana: 1, abre: '11:00', fecha: '15:00' }]} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Mais um período' }))
    const opcoes = criarMutate.mock.calls[0]![1] as { onError: (e: unknown) => void }
    fireEvent.change(screen.getByLabelText(/: fecha$/), { target: { value: '16:00' } })
    fireEvent.blur(screen.getByLabelText(/: fecha$/))
    await waitFor(() => expect(screen.getByText(/^Salvo:/)).toBeTruthy())
    act(() => opcoes.onError(new ApiError('horario_sobreposto', 'x', 422)))
    expect(screen.queryAllByRole('alert').filter((el) => /se sobrepõe/.test(el.textContent ?? ''))).toHaveLength(0)
  })

  it('hora igual não salva e avisa, sem descartar o que foi digitado', () => {
    montar()
    fireEvent.change(screen.getByLabelText('Sábado: abre'), { target: { value: '23:30' } })
    fireEvent.blur(screen.getByLabelText('Sábado: abre'))
    expect(screen.getByText(/não podem ser iguais/)).toBeTruthy()
    expect((screen.getByLabelText('Sábado: abre') as HTMLInputElement).value).toBe('23:30')
    expect(atualizarAsync).not.toHaveBeenCalled()
  })
})
