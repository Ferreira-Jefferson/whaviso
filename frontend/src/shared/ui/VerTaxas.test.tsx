import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { VerTaxas, type ZonaParaTaxa } from './VerTaxas'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
afterEach(cleanup)

const z = (o: Partial<ZonaParaTaxa>): ZonaParaTaxa => ({
  id: o.nome ?? 'x', nome: 'Centro', taxa_cliente_centavos: 500, frete_gratis_acima_centavos: null,
  pedido_minimo_centavos: null, ativo: true, ...o,
})

describe('VerTaxas', () => {
  it('lista bairros e taxas das zonas ativas em ordem alfabética e esconde as desativadas', () => {
    render(<VerTaxas zonas={[z({ nome: 'Vila', taxa_cliente_centavos: 800 }), z({ nome: 'Centro' }), z({ nome: 'Antiga', ativo: false })]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver taxas' }))
    const itens = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(itens).toHaveLength(2)
    expect(itens[0]).toContain('Centro')
    expect(itens[0]).toContain('R$ 5,00')
    expect(itens[1]).toContain('Vila')
    expect(itens[1]).toContain('R$ 8,00')
  })

  it('mostra pedido mínimo e frete grátis quando a zona tem', () => {
    render(<VerTaxas zonas={[z({ pedido_minimo_centavos: 3000, frete_gratis_acima_centavos: 10000 })]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver taxas' }))
    expect(screen.getByText(/Pedido mínimo de R\$ 30,00/)).toBeTruthy()
    expect(screen.getByText(/Entrega grátis acima de R\$ 100,00/)).toBeTruthy()
  })

  it('sem zona ativa, não mostra o link', () => {
    render(<VerTaxas zonas={[z({ ativo: false })]} />)
    expect(screen.queryByRole('button', { name: 'Ver taxas' })).toBeNull()
  })
})
