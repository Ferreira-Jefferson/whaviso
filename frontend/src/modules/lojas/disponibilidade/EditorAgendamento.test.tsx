// Antecedência e sinal da encomenda ficam sempre visíveis, mesmo com o agendamento desligado.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./api', () => ({
  useDefinirAgendamento: () => ({ mutate: vi.fn(), isPending: false }),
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
})
