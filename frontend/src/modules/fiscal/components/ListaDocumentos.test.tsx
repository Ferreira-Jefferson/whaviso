// patricia-l8-cancelar-nota: "Cancelar nota" só aparece com prazo aberto, pede o motivo (15+ caracteres)
// e, fora do prazo, a tela explica que não dá mais para cancelar.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const cancelar = vi.fn()
const emitirMut = vi.fn().mockResolvedValue({})
const doc = (id: string, over: Record<string, unknown> = {}) => ({
  id, pedido_id: `p-${id}`, pedido_codigo: `P${id}`, tipo: 'nfce', status: 'emitido', chave: '1'.repeat(44), link: null,
  erro: null, valor_total_centavos: 3500, tentativas: 1, emitido_em: '2026-12-16T10:00:00.000Z',
  cancelado_em: null, cancelamento_motivo: null, cancelavel_ate: '2026-12-17T10:00:00.000Z',
  criado_em: '2026-12-16T10:00:00.000Z', atualizado_em: '2026-12-16T10:00:00.000Z', ...over,
})
const docs = [
  doc('a'),
  doc('b', { cancelavel_ate: null }),
  doc('c', { status: 'cancelado', cancelado_em: '2026-12-16T11:00:00.000Z', cancelamento_motivo: 'Cliente desistiu do pedido' }),
  doc('d', { tipo: 'nfse', cancelavel_ate: null }),
]
vi.mock('../api', () => ({
  useDocumentosFiscais: () => ({ isPending: false, isError: false, isSuccess: true, refetch: vi.fn(), data: docs }),
  useEmitirDocumento: () => ({ mutateAsync: emitirMut, isPending: false }),
  useCancelarDocumento: () => ({ mutate: cancelar, isPending: false }),
}))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import { ListaDocumentos } from './ListaDocumentos'

describe('ListaDocumentos: cancelar nota', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(() => {
    cleanup()
    cancelar.mockClear()
  })

  it('só a nota dentro do prazo tem o botão; fora do prazo a tela explica; NFS-e vai à prefeitura', () => {
    render(<ListaDocumentos />)
    // A tabela repete cada linha no leiaute de celular: cada aviso aparece o mesmo número de vezes que o botão.
    const botoes = screen.getAllByRole('button', { name: 'Cancelar nota' }).length
    expect(botoes).toBeGreaterThan(0)
    expect(screen.getAllByText(/Não dá mais para cancelar: o prazo de 24 horas/)).toHaveLength(botoes)
    expect(screen.getAllByText(/se cancela na prefeitura/)).toHaveLength(botoes)
    expect(screen.getAllByText(/Motivo: Cliente desistiu do pedido/)).toHaveLength(botoes)
  })

  it('motivo curto não envia; com 15 caracteres envia o motivo e o id da nota', () => {
    render(<ListaDocumentos />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancelar nota' })[0]!)
    const campo = screen.getByRole('textbox')
    fireEvent.change(campo, { target: { value: 'curto' } })
    const botoes = screen.getAllByRole('button', { name: 'Cancelar nota' })
    fireEvent.click(botoes[botoes.length - 1]!)
    expect(cancelar).not.toHaveBeenCalled()
    expect(screen.getByText('Explique o motivo em pelo menos 15 caracteres.')).toBeTruthy()
    fireEvent.change(campo, { target: { value: 'Cliente desistiu do pedido' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancelar nota' }).pop()!)
    expect(cancelar).toHaveBeenCalledWith({ id: 'a', motivo: 'Cliente desistiu do pedido' }, expect.anything())
  }, 60_000)

  it('nota cancelada sem outra viva oferece a substituta e emite pelo mesmo pedido (patricia-l9-nota-substituta)', () => {
    render(<ListaDocumentos />)
    const botoes = screen.getAllByRole('button', { name: 'Emitir nota substituta' })
    expect(botoes.length).toBeGreaterThan(0)
    fireEvent.click(botoes[0]!)
    expect(emitirMut).toHaveBeenCalledWith({ pedido_id: 'p-c', tipo: 'nfce' })
  })
})
