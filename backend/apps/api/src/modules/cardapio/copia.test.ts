// Copiar itens entre lojas da MESMA conta (com as escolhas do cliente) e isolamento entre contas.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip

d('cardapio: copiar item para outra loja', () => {
  let m: Mundo
  let itemP: string
  let itemG: string
  let catId: string

  beforeAll(async () => {
    m = await montarMundo()
    const dono = m.dono
    const grupo = (
      await chamar(m, dono, m.lojaA, 'POST', '/grupos', {
        nome: 'Mistura do dia',
        obrigatorio: true,
        min_escolhas: 1,
        max_escolhas: 1,
        opcoes: [{ nome: 'Frango assado' }, { nome: 'Bife acebolado', preco_centavos: 200 }, { nome: 'Linguiça' }],
      })
    ).corpo
    catId = (await chamar(m, dono, m.lojaA, 'POST', '/categorias', { nome: 'Marmitas' })).corpo.id
    itemP = (await chamar(m, dono, m.lojaA, 'POST', '/itens', { categoria_id: catId, nome: 'Marmita P', preco_centavos: 2000 })).corpo.id
    itemG = (await chamar(m, dono, m.lojaA, 'POST', '/itens', { categoria_id: catId, nome: 'Marmita G', preco_centavos: 2800 })).corpo.id
    for (const id of [itemP, itemG]) {
      const r = await chamar(m, dono, m.lojaA, 'PUT', `/itens/${id}/grupos`, { excecoes: [{ grupo_id: grupo.id, incluir: true }] })
      expect(r.status).toBe(200)
    }
  })
  afterAll(async () => {
    await encerrar(m)
  })

  it('copia o item com categoria e grupo de opcoes; a escolha obrigatoria vai junto', async () => {
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/itens/copiar', { loja_destino_id: m.lojaA2, item_ids: [itemP] })
    expect(r.status).toBe(200)
    expect(r.corpo.copiados).toBe(1)
    expect(r.corpo.ignorados).toBe(0)

    const arvore = await chamar(m, m.dono, m.lojaA2, 'GET', '/')
    const cat = arvore.corpo.categorias.find((c: { nome: string }) => c.nome === 'Marmitas')
    expect(cat.itens.map((i: { nome: string }) => i.nome)).toEqual(['Marmita P'])
    const item = cat.itens[0]
    expect(item.preco_centavos).toBe(2000)
    expect(item.grupos).toHaveLength(1)
    expect(item.grupos[0].nome).toBe('Mistura do dia')
    expect(item.grupos[0].obrigatorio).toBe(true)
    expect(item.grupos[0].opcoes.map((o: { nome: string; preco_centavos: number }) => [o.nome, o.preco_centavos])).toEqual([
      ['Frango assado', 0],
      ['Bife acebolado', 200],
      ['Linguiça', 0],
    ])
    // A loja de origem segue igual.
    const origem = await chamar(m, m.dono, m.lojaA, 'GET', '/')
    expect(origem.corpo.categorias[0].itens).toHaveLength(2)
  })

  it('copiar de novo nao duplica: item repetido e ignorado e o grupo e reaproveitado', async () => {
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/itens/copiar', { loja_destino_id: m.lojaA2, item_ids: [itemP, itemG] })
    expect(r.corpo.copiados).toBe(1)
    expect(r.corpo.ignorados).toBe(1)
    const grupos = await chamar(m, m.dono, m.lojaA2, 'GET', '/grupos')
    expect(grupos.corpo.grupos.filter((g: { nome: string }) => g.nome === 'Mistura do dia')).toHaveLength(1)
    const arvore = await chamar(m, m.dono, m.lojaA2, 'GET', '/')
    const nomes = arvore.corpo.categorias.flatMap((c: { itens: { nome: string }[] }) => c.itens.map((i) => i.nome))
    expect(nomes.sort()).toEqual(['Marmita G', 'Marmita P'])
  })

  it('isolamento: nunca copia para loja de outra conta nem de uma loja que o usuario nao acessa', async () => {
    const paraB = await chamar(m, m.dono, m.lojaA, 'POST', '/itens/copiar', { loja_destino_id: m.lojaB, item_ids: [itemP] })
    expect(paraB.status).toBe(404)
    // O dono da conta B nao copia item da loja A (a origem e a loja ativa dele).
    const deA = await chamar(m, m.donoB, m.lojaB, 'POST', '/itens/copiar', { loja_destino_id: m.lojaB, item_ids: [itemP] })
    expect([404, 422]).toContain(deA.status)
    const paraA = await chamar(m, m.donoB, m.lojaB, 'POST', '/itens/copiar', { loja_destino_id: m.lojaA, item_ids: [itemP] })
    expect(paraA.status).toBe(404)
    // Gerente so da loja A: A2 e da mesma conta, mas ele nao a acessa.
    const gerente = await chamar(m, m.gerente, m.lojaA, 'POST', '/itens/copiar', { loja_destino_id: m.lojaA2, item_ids: [itemP] })
    expect(gerente.status).toBe(404)
    // Nada vazou para a loja B.
    const arvoreB = await chamar(m, m.donoB, m.lojaB, 'GET', '/')
    expect(JSON.stringify(arvoreB.corpo)).not.toContain('Marmita')
  })

  it('recusa destino igual a origem e item que nao e da loja ativa', async () => {
    const igual = await chamar(m, m.dono, m.lojaA, 'POST', '/itens/copiar', { loja_destino_id: m.lojaA, item_ids: [itemP] })
    expect(igual.status).toBe(422)
    const alheio = await chamar(m, m.dono, m.lojaA2, 'POST', '/itens/copiar', { loja_destino_id: m.lojaA, item_ids: [itemG] })
    expect(alheio.status).toBe(404)
  })

  it('atendente nao copia (precisa de cardapio:gerir)', async () => {
    const r = await chamar(m, m.atendente, m.lojaA, 'POST', '/itens/copiar', { loja_destino_id: m.lojaA2, item_ids: [itemP] })
    expect(r.status).toBe(403)
  })
})
