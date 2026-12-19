// Antecedência e sinal da encomenda ficam sempre visíveis, mesmo com o agendamento desligado.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }))
vi.mock('./api', () => ({
  useDefinirAgendamento: () => ({ mutate, isPending: false }),
}))

import { ToastProvider } from '@/shared/ui'
import { EditorAgendamento } from './EditorAgendamento'
import type { Agendamento } from './api'

afterEach(cleanup)

describe('EditorAgendamento: regras da encomenda', () => {
  it('mostra antecedência e sinal com o agendamento desligado', () => {
    const desligado = {
      modo: 'desligado',
      inicio: null,
      fim: null,
      dias: [],
      antecedencia_min_horas: 48,
      sinal_percentual: 50,
      atualizado_em: '2026-01-01T00:00:00.000Z',
    } as Agendamento
    render(
      <ToastProvider>
        <EditorAgendamento agendamento={desligado} />
      </ToastProvider>,
    )
    expect(screen.getByText('Encomendas')).toBeTruthy()
    const campos = screen.getAllByRole('spinbutton') as HTMLInputElement[]
    expect(campos.map((c) => c.value)).toEqual(['48', '50'])
  })

  it('mostra o aviso fixo na tela depois de salvar (o toast fica atrás do diálogo da loja)', () => {
    mutate.mockImplementation((_corpo, opcoes) => opcoes.onSuccess())
    const desligado = {
      modo: 'desligado',
      inicio: null,
      fim: null,
      dias: [],
      antecedencia_min_horas: 48,
      sinal_percentual: 50,
      atualizado_em: '2026-01-01T00:00:00.000Z',
    } as Agendamento
    render(
      <ToastProvider>
        <EditorAgendamento agendamento={desligado} />
      </ToastProvider>,
    )
    expect(screen.queryByText(/Salvo: o agendamento/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar agendamento' }))
    expect(screen.getByText(/Salvo: o agendamento/)).toBeTruthy()
  })
})
