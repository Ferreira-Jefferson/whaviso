// patricia-r12-003: item com preço e tamanhos que somam mostra o total de cada tamanho na lista.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ItemResolvido } from '@/shared/contracts/_generated/cardapio'
import { ItemLinha } from './ItemLinha'

afterEach(cleanup)

function bolo(preco: number): ItemResolvido {
  return {
    id: 'i1',
    nome: 'Bolo',
    descricao: null,
    preco_centavos: preco,
    ativo: true,
    disponivel: true,
    sugerivel: false,
    so_encomenda: false,
    programacao: null,
    grupos: [
      {
        id: 'g1',
        nome: 'Tamanho',
        tipo: 'tamanho',
        aplica_a_opcao_id: null,
        opcoes: [
          { id: 'o1', nome: '1 kg', preco_centavos: 12000, disponivel: true },
          { id: 'o2', nome: '2 kg', preco_centavos: 22000, disponivel: true },
        ],
      },
    ],
  } as unknown as ItemResolvido
}

const props = { ocupado: false, aoAlternar: () => {} }

describe('ItemLinha', () => {
  it('mostra o total por tamanho quando o item tem preço e o tamanho soma', () => {
    render(<ItemLinha item={bolo(12000)} {...props} />)
    expect(document.body.textContent).toMatch(/Total por tamanho: 1 kg R\$\s*240,00 · 2 kg R\$\s*340,00/)
  })
  it('não repete a linha quando o preço vem dos tamanhos (já mostra "a partir de")', () => {
    render(<ItemLinha item={bolo(0)} {...props} />)
    expect(document.body.textContent).not.toMatch(/Total por tamanho/)
    expect(screen.getByText(/a partir de/)).toBeTruthy()
  })
})
