// Item que só sai por encomenda: o dono liga e desliga a marca, e ela aparece no painel.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip

d('cardapio: item só por encomenda', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    await encerrar(m)
  })

  it('cria o item com a marca, lê no painel e desliga com PATCH', async () => {
    const cat = (await chamar(m, m.dono, m.lojaA, 'POST', '/categorias', { nome: 'Bolos' })).corpo.id
    const padrao = await chamar(m, m.dono, m.lojaA, 'POST', '/itens', { preco_centavos: 1000, categoria_id: cat, nome: 'Coxinha' })
    expect(padrao.corpo.so_encomenda).toBe(false)

    const bolo = await chamar(m, m.dono, m.lojaA, 'POST', '/itens', { preco_centavos: 1000, categoria_id: cat, nome: 'Bolo de festa', so_encomenda: true })
    expect(bolo.status).toBe(201)
    expect(bolo.corpo.so_encomenda).toBe(true)

    const painel = await chamar(m, m.dono, m.lojaA, 'GET', '/')
    const itens = painel.corpo.categorias.flatMap((c: { itens: { nome: string; so_encomenda: boolean }[] }) => c.itens)
    expect(itens.find((i: { nome: string }) => i.nome === 'Bolo de festa').so_encomenda).toBe(true)
    expect(itens.find((i: { nome: string }) => i.nome === 'Coxinha').so_encomenda).toBe(false)

    // Editar outro campo não apaga a marca.
    const renomeado = await chamar(m, m.dono, m.lojaA, 'PATCH', `/itens/${bolo.corpo.id}`, { nome: 'Bolo grande' })
    expect(renomeado.corpo.so_encomenda).toBe(true)

    const livre = await chamar(m, m.dono, m.lojaA, 'PATCH', `/itens/${bolo.corpo.id}`, { so_encomenda: false })
    expect(livre.corpo.so_encomenda).toBe(false)
  })
})
