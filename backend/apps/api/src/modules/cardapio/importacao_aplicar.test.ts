// Tema 37: a importação aprovada grava tudo numa transação, ou entra tudo, ou nada.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip
if (!online) console.warn('[cardapio/importacao_aplicar] banco inacessivel: integracao PULADA.')

const grupoBom = { nome: 'Borda', tipo: 'customizado', obrigatorio: true, min_escolhas: 1, max_escolhas: 1, opcoes: [{ nome: 'Catupiry', preco_centavos: 500 }, { nome: 'Cheddar', preco_centavos: 500 }] }

d('cardapio: aplicar importação em transação', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    await encerrar(m)
  })

  async function categoriasDaLoja(loja: string): Promise<string[]> {
    const r = await chamar(m, m.dono, loja, 'GET', '/')
    return (r.corpo.categorias as { nome: string }[]).map((c) => c.nome)
  }

  it('cria categorias, itens, grupos e opções num passo só', async () => {
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/importacao/aplicar', {
      categorias: [
        { nome: 'Pizzas Imp', descricao: null, itens: [{ nome: 'Calabresa', descricao: null, preco_centavos: 4500, grupos: [grupoBom] }, { nome: 'Mussarela', descricao: null, preco_centavos: 4000, grupos: [] }] },
        { nome: 'Bebidas Imp', descricao: null, itens: [{ nome: 'Guaraná', descricao: null, preco_centavos: 800, grupos: [] }] },
      ],
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(r.corpo).toEqual({ categorias: 2, itens: 3, grupos: 1 })
    const arv = await chamar(m, m.dono, m.lojaA, 'GET', '/')
    const pizzas = (arv.corpo.categorias as { nome: string; itens: { nome: string; grupos: { nome: string }[] }[] }[]).find((c) => c.nome === 'Pizzas Imp')
    expect(pizzas?.itens.map((i) => i.nome)).toEqual(['Calabresa', 'Mussarela'])
    expect(pizzas?.itens[0]?.grupos.map((g) => g.nome)).toEqual(['Borda'])
  })

  it('uma falha no meio desfaz tudo: nenhuma categoria nem item fica pela metade', async () => {
    const antes = await categoriasDaLoja(m.lojaA)
    const ruim = { ...grupoBom, nome: 'Ruim', min_escolhas: 5 }
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/importacao/aplicar', {
      categorias: [
        { nome: 'Entra e sai', descricao: null, itens: [{ nome: 'Item A', descricao: null, preco_centavos: 1000, grupos: [grupoBom] }] },
        { nome: 'Quebra aqui', descricao: null, itens: [{ nome: 'Item B', descricao: null, preco_centavos: 1000, grupos: [ruim] }] },
      ],
    })
    expect(r.status).toBe(422)
    expect(await categoriasDaLoja(m.lojaA)).toEqual(antes)
  })

  it('item sem preço recusa o lote inteiro com o nome do item', async () => {
    const antes = await categoriasDaLoja(m.lojaA)
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/importacao/aplicar', {
      categorias: [{ nome: 'Sem preço', descricao: null, itens: [{ nome: 'Brinde', descricao: null, preco_centavos: 0, grupos: [] }] }],
    })
    expect(r.status).toBe(422)
    expect(JSON.stringify(r.corpo)).toContain('Brinde')
    expect(await categoriasDaLoja(m.lojaA)).toEqual(antes)
  })

  it('categoria_id reaproveita a categoria da loja; categoria de outra loja é recusada', async () => {
    const cat = await chamar(m, m.dono, m.lojaA, 'POST', '/categorias', { nome: 'Já existe' })
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/importacao/aplicar', {
      categorias: [{ categoria_id: cat.corpo.id, nome: 'Já existe', descricao: null, itens: [{ nome: 'Pudim', descricao: null, preco_centavos: 900, grupos: [] }] }],
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(await categoriasDaLoja(m.lojaA)).toEqual(expect.arrayContaining(['Já existe']))
    expect((await categoriasDaLoja(m.lojaA)).filter((n) => n === 'Já existe')).toHaveLength(1)
    const alheia = await chamar(m, m.dono, m.lojaA, 'POST', '/importacao/aplicar', {
      categorias: [{ categoria_id: '00000000-0000-4000-8000-000000000000', nome: 'Fantasma', descricao: null, itens: [] }],
    })
    expect(alheia.status).toBe(422)
  })

  it('o atendente não aplica importação', async () => {
    const r = await chamar(m, m.atendente, m.lojaA, 'POST', '/importacao/aplicar', {
      categorias: [{ nome: 'X', descricao: null, itens: [] }],
    })
    expect(r.status).toBe(403)
  })
})
