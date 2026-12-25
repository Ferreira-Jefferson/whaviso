// Cida r4 (P3): o texto do Mover só promete "voltar" quando a api oferece voltar uma etapa.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { MoverPedidoDialog } from './MoverPedidoDialog'

const card = (status: PedidoCard['status'], destinos: PedidoCard['destinos']): PedidoCard =>
  ({ id: 'x', codigo: '261215-001', status, modalidade: 'entrega', destinos }) as PedidoCard

const renderDialog = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('MoverPedidoDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  })
  afterEach(cleanup)

  it('só avanço: não diz que dá para voltar', () => {
    renderDialog(<MoverPedidoDialog card={card('novo', ['em_preparo'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText(/Para onde vai o pedido/)).toBeTruthy()
    expect(screen.queryByText(/voltar/i)).toBeNull()
    expect(screen.getByText('Avançar')).toBeTruthy()
  })

  it('com problema: todos os destinos dizem Retomar, nenhum diz Voltar', () => {
    renderDialog(<MoverPedidoDialog card={card('problema', ['em_preparo', 'pronto', 'saiu_entrega', 'entregue'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText(/Em que etapa ele volta ao fluxo/)).toBeTruthy()
    expect(screen.getAllByText('Retomar')).toHaveLength(4)
    expect(screen.queryByText('Voltar')).toBeNull()
  })

  it('cancelado: o texto diz cancelado, não problema (marcos-r12-002)', () => {
    const c = card('cancelado', ['em_preparo'])
    renderDialog(<MoverPedidoDialog card={c} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText(/Este pedido está cancelado/)).toBeTruthy()
    expect(screen.queryByText(/com problema/)).toBeNull()
  })

  it('entrega pronta sem motoboy: explica e leva a Entregas', () => {
    renderDialog(<MoverPedidoDialog card={card('pronto', [])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText(/escolha o motoboy/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir para Entregas' }).getAttribute('href')).toBe('/despacho')
  })

  it('Mover livre: de Em preparo, mostra todas as etapas, voltando e avançando', () => {
    const chamadas: string[] = []
    renderDialog(<MoverPedidoDialog card={card('em_preparo', ['novo', 'pronto', 'saiu_entrega', 'entregue', 'problema'])} ocupado={false} aoEscolher={(s) => chamadas.push(s)} aoCancelar={() => undefined} />)
    expect(screen.getByText('Está aqui').closest('[aria-current="step"]')?.textContent).toContain('Em preparo')
    for (const titulo of ['Novo', 'Pronto', 'Saiu para entrega', 'Entregue']) expect(screen.getByText(titulo)).toBeTruthy()
    expect(screen.getAllByText('Voltar')).toHaveLength(1)
    expect(screen.getAllByText('Avançar')).toHaveLength(3)
    fireEvent.click(screen.getByText('Novo'))
    expect(chamadas).toEqual(['novo'])
  })

  it('sem entregador: "Saiu para entrega" aparece com o que falta fazer, e as outras etapas seguem livres', () => {
    renderDialog(<MoverPedidoDialog card={card('novo', ['em_preparo', 'pronto', 'entregue', 'problema', 'cancelado'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getByText('Saiu para entrega').closest('button')).toBeNull()
    expect(screen.getByText(/escolha o motoboy/)).toBeTruthy()
    for (const titulo of ['Em preparo', 'Pronto', 'Entregue', 'Problema']) expect(screen.getByText(titulo).closest('button')).toBeTruthy()
  })

  it('pedido entregue pode voltar para qualquer etapa do fluxo', () => {
    renderDialog(<MoverPedidoDialog card={card('entregue', ['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'problema'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => undefined} />)
    expect(screen.getAllByText('Voltar')).toHaveLength(4)
    expect(screen.queryByText('Avançar')).toBeNull()
  })

  it('pedido com problema tem botão Fechar que sai do diálogo (cida-r14, P3)', () => {
    let fechou = 0
    renderDialog(<MoverPedidoDialog card={card('problema', ['em_preparo'])} ocupado={false} aoEscolher={() => undefined} aoCancelar={() => { fechou += 1 }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(fechou).toBe(1)
  })
})
