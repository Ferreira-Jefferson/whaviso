// patricia-r1-p3-07: o preço da opção diz, em palavras, que soma ao preço do item.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { OpcaoDialog } from './OpcaoDialog'

vi.mock('../api', () => ({
  useCriarOpcao: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAtualizarOpcao: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

describe('OpcaoDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
    // jsdom devolve retângulos zerados e o tooltip entra em laço ao se ajustar: dá uma posição fixa.
    Element.prototype.getBoundingClientRect = () =>
      ({ left: 100, right: 200, top: 300, bottom: 320, width: 100, height: 20, x: 100, y: 300, toJSON: () => ({}) }) as DOMRect
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1024 })
  })
  afterEach(cleanup)

  it('a dica do preço explica que soma ao preço do item, com exemplo', () => {
    render(<OpcaoDialog aberto opcao={null} grupoId="g1" onFechar={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sobre: Preço' }))
    const dica = screen.getByRole('tooltip').textContent ?? ''
    expect(dica).toMatch(/soma ao preço do item/)
    expect(dica).toMatch(/R\$ 20,00.*R\$ 5,00.*R\$ 25,00/)
  })

  it('a dica do nome diz que a opção não aparece sozinha e que não se cadastra de novo como item (cida-r10-p3-adicional-duplicado)', () => {
    render(<OpcaoDialog aberto opcao={null} grupoId="g1" onFechar={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sobre: Nome' }))
    const dica = screen.getByRole('tooltip').textContent ?? ''
    expect(dica).toMatch(/Não cadastre o mesmo adicional de novo como item/)
  })
})
