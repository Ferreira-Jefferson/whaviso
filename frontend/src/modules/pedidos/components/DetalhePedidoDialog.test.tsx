// Cida l7: no detalhe do pedido à mão o telefone vinha mascarado e sem jeito de ver o número inteiro.
// Agora usa o TelefoneRevelavel (mesmo cargo e mesma auditoria da ficha do cliente).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const revelar = vi.fn<(id: string) => Promise<string>>(async () => '+5511966660000')

let extra: Record<string, unknown> = {}
vi.mock('../api', () => ({
  usePedido: () => ({
    isPending: false,
    isError: false,
    data: {
      id: 'p-1', codigo: 'A-12', status: 'novo', origem: 'manual', modalidade: 'retirada',
      subtotal_centavos: 2200, taxa_entrega_centavos: 0, total_centavos: 2200, forma_pagamento: 'pix', troco_para_centavos: null, situacao_pagamento: 'quitado', falta_receber_centavos: 0, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false,
      observacao: null, cliente_suspeito: false, cliente_suspeito_motivo: null, problema_motivo: null, entregue_em: null, agendado_para: null, sinal_centavos: 0,
      motoboy_nome: null, cliente: { id: 'c-1', nome: 'Ana', telefone_mascarado: '+55 ** *****-0000' }, endereco: null, itens: [],
      ...extra,
    },
  }),
  useRegistrarSinal: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('../api_manual', () => ({ revelarTelefoneDoCliente: (id: string) => revelar(id) }))
let sem: string[] = []
vi.mock('@/shared/tenant', () => ({ useLojaAtiva: () => ({ nome: 'Loja' }), usePodeNaLojaAtiva: (c: string) => !sem.includes(c) }))

import { ToastProvider } from '@/shared/ui'
import { DetalhePedidoDialog } from './DetalhePedidoDialog'

describe('DetalhePedidoDialog: telefone', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(() => {
    cleanup()
    extra = {}
    sem = []
  })

  it('entrega em bairro sem zona avisa que a taxa não veio de uma zona (joana-r8v-25)', () => {
    extra = { modalidade: 'entrega', fora_da_area: true, taxa_entrega_centavos: 0 }
    render(
      <MemoryRouter>
        <ToastProvider>
          <DetalhePedidoDialog pedidoId="p-1" aoFechar={() => undefined} />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText(/Bairro fora das zonas de entrega/)).toBeTruthy()
  })

  it('entrega dentro da área não mostra o aviso', () => {
    extra = { modalidade: 'entrega', fora_da_area: false }
    render(
      <MemoryRouter>
        <ToastProvider>
          <DetalhePedidoDialog pedidoId="p-1" aoFechar={() => undefined} />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.queryByText(/Bairro fora das zonas de entrega/)).toBeNull()
  })

  it('mostra o mascarado e revela o número inteiro ao tocar em "Mostrar número"', async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <DetalhePedidoDialog pedidoId="p-1" aoFechar={() => undefined} />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('+55 ** *****-0000')).toBeTruthy()
    expect(revelar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Mostrar número/ }))
    await waitFor(() => expect(screen.getByText('+5511966660000')).toBeTruthy())
    expect(revelar).toHaveBeenCalledWith('c-1')
  })

  it('atalho "Emitir nota deste pedido" some para cargo sem fiscal:ver (joana-r10-001)', () => {
    sem = ['fiscal:ver']
    render(
      <MemoryRouter>
        <ToastProvider>
          <DetalhePedidoDialog pedidoId="p-1" aoFechar={() => undefined} />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.queryByText('Emitir nota deste pedido')).toBeNull()
  })

  it('atalho "Emitir nota deste pedido" aparece com fiscal:ver', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <DetalhePedidoDialog pedidoId="p-1" aoFechar={() => undefined} />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('Emitir nota deste pedido')).toBeTruthy()
  })
  it('bairro igual à cidade aparece uma vez só (cida-r17-001)', () => {
    extra = { modalidade: 'entrega', endereco: { logradouro: 'Rua Doutor Zuquim', numero: '100', complemento: null, bairro: 'Limão', cidade: 'Limão', uf: 'SP', referencia: null } }
    render(
      <MemoryRouter>
        <ToastProvider>
          <DetalhePedidoDialog pedidoId="p-1" aoFechar={() => undefined} />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('Limão')).toBeTruthy()
  })

  it('bairro e cidade diferentes aparecem os dois (cida-r17-001)', () => {
    extra = { modalidade: 'entrega', endereco: { logradouro: 'Rua A', numero: null, complemento: null, bairro: 'Limão', cidade: 'São Paulo', uf: 'SP', referencia: null } }
    render(
      <MemoryRouter>
        <ToastProvider>
          <DetalhePedidoDialog pedidoId="p-1" aoFechar={() => undefined} />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('Limão · São Paulo/SP')).toBeTruthy()
  })
})
