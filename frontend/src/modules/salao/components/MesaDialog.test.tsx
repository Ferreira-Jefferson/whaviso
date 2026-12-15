// MesaDialog: criar várias mesas de uma vez (kenji-r5) e o texto de lugares sem duplicar.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MesaSaida } from '@/shared/contracts/_generated/salao'
import { MesaDialog } from './MesaDialog'
import { MesaCard } from './MesaCard'

const criar = vi.fn(async () => ({}))
const criarLote = vi.fn(async () => ({ itens: [] }))
vi.mock('../api', () => ({
  useCriarMesa: () => ({ mutateAsync: criar, isPending: false }),
  useCriarMesasEmLote: () => ({ mutateAsync: criarLote, isPending: false }),
  useAtualizarMesa: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

describe('MesaDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)
  beforeEach(() => {
    criar.mockClear()
    criarLote.mockClear()
  })

  it('uma mesa só continua usando o nome digitado', async () => {
    render(<MesaDialog aberto mesa={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Mesa 1'), { target: { value: 'Varanda' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ nome: 'Varanda', capacidade: null }))
    expect(criarLote).not.toHaveBeenCalled()
  })

  it('quantidade 10 cria as mesas em lote, com o nome como prefixo', async () => {
    render(<MesaDialog aberto mesa={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText('1'), { target: { value: '10' } })
    fireEvent.change(screen.getByPlaceholderText('Ex.: 4'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(criarLote).toHaveBeenCalledWith({ prefixo: 'Mesa', quantidade: 10, capacidade: 4 }))
    expect(criar).not.toHaveBeenCalled()
  })

  it('a mesa mostra os lugares uma vez só, escrito por extenso', () => {
    const mesa = {
      id: 'm1',
      nome: 'Mesa 1',
      capacidade: 4,
      ativo: true,
      comanda_aberta_id: null,
      comanda_aberta_total_centavos: null,
      criado_em: '2026-12-15T10:00:00.000Z',
    } as MesaSaida
    render(
      <MesaCard
        mesa={mesa}
        selecionada={false}
        abrindo={false}
        aoAbrirComanda={() => {}}
        aoVerComanda={() => {}}
        aoEditar={() => {}}
      />,
    )
    expect(screen.getAllByText('4 lugares')).toHaveLength(1)
  })
})
