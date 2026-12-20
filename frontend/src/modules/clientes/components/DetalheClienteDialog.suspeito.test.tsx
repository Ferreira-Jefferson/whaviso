// Ficha do cliente: marcar e remover a marca de suspeito (só com clientes:gerir).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

let permissoes: string[] = ['clientes:gerir']
vi.mock('@/shared/tenant', () => ({ usePodeNaLojaAtiva: (c: string) => permissoes.includes(c) }))

const mutar = vi.fn()
let detalhe: Record<string, unknown>
vi.mock('../api', () => ({
  useClienteDetalhe: () => ({ data: detalhe, isPending: false, isError: false }),
  useAtualizarCliente: () => ({ mutate: mutar, isPending: false }),
  revelarTelefoneCliente: vi.fn(),
}))

import { ToastProvider } from '@/shared/ui'
import { DetalheClienteDialog } from './DetalheClienteDialog'

const base = {
  id: 'c1',
  nome: 'Ana',
  telefone_mascarado: '+55 ** *****-1234',
  documento_resumo: null,
  criado_em: '2026-01-01T10:00:00Z',
  enderecos: [],
  resumo_pedidos: { total: 1, ultimo_pedido_em: null, total_gasto_centavos: 1000, fiado_em_aberto_centavos: 0 },
}

function abrir() {
  render(
    <ToastProvider>
      <DetalheClienteDialog id="c1" aoFechar={() => {}} />
    </ToastProvider>,
  )
}

describe('Ficha do cliente: suspeito', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => {
    permissoes = ['clientes:gerir']
    mutar.mockReset()
    detalhe = { ...base, suspeito: false, suspeito_motivo: null, suspeito_em: null }
  })
  afterEach(cleanup)

  it('marca como suspeito com o motivo digitado', () => {
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como suspeito' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Comprovante antigo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como suspeito' }))
    expect(mutar.mock.calls[0]?.[0]).toEqual({ id: 'c1', suspeito: true, suspeito_motivo: 'Comprovante antigo' })
  })

  it('motivo vazio vai como null', () => {
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como suspeito' }))
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como suspeito' }))
    expect(mutar.mock.calls[0]?.[0]).toEqual({ id: 'c1', suspeito: true, suspeito_motivo: null })
  })

  it('cliente suspeito mostra o alerta com o motivo e remove a marca', () => {
    detalhe = { ...base, suspeito: true, suspeito_motivo: 'Endereço de terceiro', suspeito_em: '2026-12-01T10:00:00Z' }
    abrir()
    expect(screen.getByRole('alert').textContent).toContain('Endereço de terceiro')
    fireEvent.click(screen.getByRole('button', { name: 'Remover marca' }))
    expect(mutar.mock.calls[0]?.[0]).toEqual({ id: 'c1', suspeito: false })
  })

  it('sem clientes:gerir não há botão, mas o alerta continua visível', () => {
    permissoes = []
    detalhe = { ...base, suspeito: true, suspeito_motivo: 'x', suspeito_em: null }
    abrir()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Remover marca' })).toBeNull()
    cleanup()
    detalhe = { ...base, suspeito: false, suspeito_motivo: null, suspeito_em: null }
    abrir()
    expect(screen.queryByRole('button', { name: 'Marcar como suspeito' })).toBeNull()
  })
})
