// Semana de horários: rascunho único, um Salvar, sugestão na loja nova e conferência antes de enviar.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const criarAsync = vi.fn(async (...args: unknown[]) => ({ args }))
const atualizarAsync = vi.fn(async (...args: unknown[]) => ({ args }))
const desativarAsync = vi.fn(async (...args: unknown[]) => ({ args }))
vi.mock('./api', () => ({
  useCriarHorario: () => ({ mutateAsync: criarAsync }),
  useAtualizarHorario: () => ({ mutateAsync: atualizarAsync }),
  useDesativarHorario: () => ({ mutateAsync: desativarAsync }),
}))

import { ApiError } from '@/shared/api_client'
import { ToastProvider } from '@/shared/ui'
import { EditorHorarioAtendimento } from './EditorHorarioAtendimento'
import type { Horario } from './api'

const faixa = (id: string, dia: number, abre: string, fecha: string) =>
  ({ id, dia_semana: dia, abre, fecha, ativo: true, criado_em: '2026-01-01T00:00:00.000Z' }) as Horario

function montar(itens: Horario[]) {
  return render(
    <ToastProvider>
      <EditorHorarioAtendimento itens={itens} />
    </ToastProvider>,
  )
}

afterEach(() => {
  cleanup()
  criarAsync.mockClear()
  atualizarAsync.mockClear()
  desativarAsync.mockClear()
})

describe('EditorHorarioAtendimento', () => {
  it('loja nova: segunda a sábado vêm como sugestão e um Salvar cria os 6 dias', async () => {
    montar([])
    expect(screen.getByText(/A semana abaixo é uma sugestão/)).toBeTruthy()
    expect(screen.getAllByLabelText(/: abre$/)).toHaveLength(6)
    expect(screen.getAllByRole('button', { name: 'Abrir neste dia' })).toHaveLength(1)
    expect(criarAsync).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horários' }))
    await waitFor(() => expect(criarAsync).toHaveBeenCalledTimes(6))
    expect(criarAsync).toHaveBeenCalledWith({ dia_semana: 1, abre: '09:00', fecha: '18:00' })
    expect(criarAsync).not.toHaveBeenCalledWith(expect.objectContaining({ dia_semana: 0 }))
  })

  it('editar vários dias grava tudo num Salvar só e não grava antes', async () => {
    montar([faixa('a', 1, '09:00', '18:00'), faixa('b', 2, '09:00', '18:00')])
    const botao = screen.getByRole('button', { name: 'Salvar horários' }) as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Segunda-feira: fecha'), { target: { value: '20:00' } })
    fireEvent.change(screen.getByLabelText('Terça-feira: abre'), { target: { value: '10:00' } })
    expect(atualizarAsync).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horários' }))
    await waitFor(() => expect(atualizarAsync).toHaveBeenCalledTimes(2))
    expect(atualizarAsync).toHaveBeenCalledWith({ id: 'a', body: { abre: '09:00', fecha: '20:00' } })
    expect(atualizarAsync).toHaveBeenCalledWith({ id: 'b', body: { abre: '10:00', fecha: '18:00' } })
    await waitFor(() => expect(screen.getAllByText('Horários salvos.').length).toBeGreaterThan(0))
  })

  it('"Copiar para os outros dias" leva o horário do dia para a semana e remove as faixas antigas', async () => {
    montar([faixa('a', 1, '11:00', '15:00'), faixa('b', 2, '09:00', '12:00')])
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Segunda-feira para os outros dias' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horários' }))
    await waitFor(() => expect(criarAsync).toHaveBeenCalledTimes(6))
    expect(desativarAsync).toHaveBeenCalledWith({ id: 'b' })
    expect(criarAsync).toHaveBeenCalledWith({ dia_semana: 0, abre: '11:00', fecha: '15:00' })
  })

  it('"Mais um período" nasce depois do anterior sem sobrepor e a sobreposição é barrada antes de enviar', async () => {
    montar([faixa('a', 1, '11:00', '15:00')])
    fireEvent.click(screen.getAllByRole('button', { name: 'Mais um período' })[0]!)
    const abres = screen.getAllByLabelText('Segunda-feira: abre')
    expect((abres[1] as HTMLInputElement).value).toBe('18:00')
    fireEvent.change(abres[1]!, { target: { value: '14:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horários' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/se sobrepõe a outro período/)
    expect(criarAsync).not.toHaveBeenCalled()
    expect(atualizarAsync).not.toHaveBeenCalled()
  })

  it('hora igual não grava e avisa', async () => {
    montar([faixa('a', 6, '09:00', '23:30')])
    fireEvent.change(screen.getByLabelText('Sábado: abre'), { target: { value: '23:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horários' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/não podem ser iguais/)
    expect(atualizarAsync).not.toHaveBeenCalled()
  })

  it('remover período desativa a faixa ao salvar', async () => {
    montar([faixa('a', 1, '09:00', '18:00')])
    fireEvent.click(screen.getByRole('button', { name: /Remover período 09:00 às 18:00 de Segunda-feira/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horários' }))
    await waitFor(() => expect(desativarAsync).toHaveBeenCalledWith({ id: 'a' }))
  })

  it('erro da api aparece em português e pede para salvar de novo', async () => {
    atualizarAsync.mockRejectedValueOnce(new ApiError('horario_sobreposto', 'Esse horário se sobrepõe.', 422))
    montar([faixa('a', 1, '09:00', '18:00')])
    fireEvent.change(screen.getByLabelText('Segunda-feira: fecha'), { target: { value: '19:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horários' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/salve de novo/)
  })
})
