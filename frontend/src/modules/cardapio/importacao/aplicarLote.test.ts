// V5 (Patrícia): o lote aprovado da importação por foto vira cardápio pelos endpoints do cardápio,
// na ordem categoria, itens, grupos e vínculo. O apiClient é falso: nenhuma chamada sai.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CardapioLote } from '@/shared/contracts/_generated/cardapio_importacao'

interface Chamada {
  metodo: 'POST' | 'PUT'
  caminho: string
  body: Record<string, unknown>
}
const chamadas: Chamada[] = []
let seq = 0
let falharNoItem: string | null = null

vi.mock('@/shared/api_client', () => {
  const responder = (metodo: 'POST' | 'PUT') => async (caminho: string, op: { body: Record<string, unknown> }) => {
    if (falharNoItem && metodo === 'POST' && caminho === '/cardapio/itens' && op.body.nome === falharNoItem) {
      falharNoItem = null
      throw new Error('queda de rede')
    }
    chamadas.push({ metodo, caminho, body: op.body })
    return { id: `id-${++seq}` }
  }
  return { apiClient: { post: responder('POST'), put: responder('PUT') } }
})

const { aplicarLote, novoProgresso, totalDeItens } = await import('./aplicarLote')

const lote = {
  categorias: [
    {
      nome: 'Sushis',
      itens: [
        {
          nome: 'Combo 20 peças',
          descricao: 'Salmão e atum',
          preco_centavos: 5990,
          grupos: [
            {
              nome: 'Molho',
              tipo: 'adicional',
              obrigatorio: true,
              min_escolhas: 1,
              max_escolhas: 1,
              opcoes: [{ nome: 'Shoyu', preco_centavos: 0 }, { nome: 'Tarê', preco_centavos: 150 }],
            },
          ],
        },
        { nome: 'Hot roll', preco_centavos: 3490, grupos: [] },
      ],
    },
    { nome: 'Bebidas', itens: [{ nome: 'Chá gelado', preco_centavos: 700, grupos: [] }] },
  ],
} as unknown as CardapioLote

beforeEach(() => {
  chamadas.length = 0
  seq = 0
  falharNoItem = null
})

describe('aplicarLote', () => {
  it('cria categoria, itens com preço em centavos, grupos com opções e o vínculo, sem loja_id no corpo', async () => {
    const feitos: number[] = []
    await aplicarLote(lote, novoProgresso(), (n) => feitos.push(n))

    expect(totalDeItens(lote)).toBe(3)
    expect(feitos).toEqual([1, 2, 3])
    expect(chamadas.map((c) => `${c.metodo} ${c.caminho.replace(/id-\d+/, 'ID')}`)).toEqual([
      'POST /cardapio/categorias',
      'POST /cardapio/itens',
      'POST /cardapio/grupos',
      'PUT /cardapio/itens/ID/grupos',
      'POST /cardapio/itens',
      'POST /cardapio/categorias',
      'POST /cardapio/itens',
    ])
    const [cat, combo, molho, vinculo, hot, , cha] = chamadas as [Chamada, Chamada, Chamada, Chamada, Chamada, Chamada, Chamada]
    expect(cat.body).toMatchObject({ nome: 'Sushis' })
    // O item cai na categoria que acabou de ser criada (id-1) e a de bebidas é outra.
    expect(combo.body).toMatchObject({ categoria_id: 'id-1', nome: 'Combo 20 peças', preco_centavos: 5990, descricao: 'Salmão e atum' })
    expect(hot.body).toMatchObject({ categoria_id: 'id-1', nome: 'Hot roll', preco_centavos: 3490 })
    expect(cha.body).toMatchObject({ categoria_id: 'id-6', nome: 'Chá gelado', preco_centavos: 700 })
    expect(molho.body).toMatchObject({
      nome: 'Molho',
      opcoes: [{ nome: 'Shoyu', preco_centavos: 0 }, { nome: 'Tarê', preco_centavos: 150 }],
    })
    // O vínculo liga o grupo criado ao item certo (id-2 é o combo).
    expect(vinculo.caminho).toBe('/cardapio/itens/id-2/grupos')
    expect(vinculo.body).toEqual({ excecoes: [{ grupo_id: 'id-3', incluir: true, ordem: 0 }] })
    for (const c of chamadas) expect(c.body).not.toHaveProperty('loja_id')
  })

  it('retoma depois de uma queda sem duplicar o que já foi criado', async () => {
    const progresso = novoProgresso()
    falharNoItem = 'Hot roll'
    await expect(aplicarLote(lote, progresso, () => {})).rejects.toThrow('queda de rede')
    const criadosAntes = chamadas.filter((c) => c.caminho === '/cardapio/itens').map((c) => c.body.nome)
    expect(criadosAntes).toEqual(['Combo 20 peças'])

    await aplicarLote(lote, progresso, () => {})

    const itens = chamadas.filter((c) => c.caminho === '/cardapio/itens').map((c) => c.body.nome)
    expect(itens).toEqual(['Combo 20 peças', 'Hot roll', 'Chá gelado'])
    expect(chamadas.filter((c) => c.caminho === '/cardapio/categorias')).toHaveLength(2)
    expect(chamadas.filter((c) => c.caminho === '/cardapio/grupos')).toHaveLength(1)
    expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(1)
  })
})
