// Tema 37: o lote aprovado da importação vira cardápio com UMA chamada à api (transação no servidor).
// O apiClient é falso: nenhuma chamada sai.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CardapioLote } from '@/shared/contracts/_generated/cardapio_importacao'

interface Chamada {
  caminho: string
  body: Record<string, unknown>
}
const chamadas: Chamada[] = []
let falhar = false

vi.mock('@/shared/api_client', () => ({
  apiClient: {
    post: async (caminho: string, op: { body: Record<string, unknown> }) => {
      if (falhar) throw new Error('queda de rede')
      chamadas.push({ caminho, body: op.body })
      return { categorias: 2, itens: 3, grupos: 1 }
    },
  },
}))

const { aplicarLote, totalDeItens, itensSemPreco } = await import('./aplicarLote')

const lote = {
  categorias: [
    {
      nome: 'Sushis',
      descricao: null,
      itens: [
        {
          nome: 'Combo 20 peças',
          descricao: 'Salmão e atum',
          preco_centavos: 5990,
          grupos: [{ nome: 'Molho', tipo: 'customizado', obrigatorio: true, min_escolhas: 1, max_escolhas: 1, opcoes: [{ nome: 'Shoyu', preco_centavos: 0 }] }],
        },
        { nome: 'Hot roll', descricao: null, preco_centavos: 3490, grupos: [] },
      ],
    },
    { nome: 'Bebidas', descricao: null, itens: [{ nome: 'Chá gelado', descricao: null, preco_centavos: 700, grupos: [] }] },
  ],
} as unknown as CardapioLote

beforeEach(() => {
  chamadas.length = 0
  falhar = false
})

describe('aplicarLote', () => {
  it('manda o lote inteiro numa chamada só, sem loja_id no corpo', async () => {
    const r = await aplicarLote(lote)
    expect(totalDeItens(lote)).toBe(3)
    expect(r).toEqual({ categorias: 2, itens: 3, grupos: 1 })
    expect(chamadas).toHaveLength(1)
    expect(chamadas[0]?.caminho).toBe('/cardapio/importacao/aplicar')
    expect(chamadas[0]?.body).toEqual(lote)
    expect(chamadas[0]?.body).not.toHaveProperty('loja_id')
  })

  it('se a chamada falha, o erro sobe e nada é repetido por conta própria', async () => {
    falhar = true
    await expect(aplicarLote(lote)).rejects.toThrow('queda de rede')
    expect(chamadas).toHaveLength(0)
  })

  it('lista os itens sem preço antes de enviar', () => {
    const l = { categorias: [{ itens: [{ nome: 'Brinde', preco_centavos: 0 }, { nome: 'Suco', preco_centavos: 500 }] }] }
    expect(itensSemPreco(l)).toEqual(['Brinde'])
  })
})
