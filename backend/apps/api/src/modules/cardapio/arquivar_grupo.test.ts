// Arquivar grupo de opções (o dono vê "apagar"): sai das listas, o histórico segue lendo (patricia-r3, grupo "Teste").
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip

d('cardapio: arquivar grupo', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    await encerrar(m)
  })

  const criarGrupo = async (nome: string) => {
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/grupos', {
      nome,
      opcoes: [{ nome: 'Uma' }, { nome: 'Outra' }],
    })
    expect(r.status).toBe(201)
    return r.corpo as { id: string; opcoes: { id: string }[] }
  }

  it('arquiva grupo sem uso: some da lista e do cardápio, a linha fica no banco', async () => {
    const g = await criarGrupo('Teste')
    const r = await chamar(m, m.dono, m.lojaA, 'POST', `/grupos/${g.id}/arquivar`)
    expect(r.status).toBe(200)
    const lista = await chamar(m, m.dono, m.lojaA, 'GET', '/grupos')
    expect(lista.corpo.grupos.some((x: { id: string }) => x.id === g.id)).toBe(false)
    const linha = await poolSuper.query('select ativo, arquivado_em from public.grupos_opcoes where id = $1', [g.id])
    expect(linha.rows[0].ativo).toBe(false)
    expect(linha.rows[0].arquivado_em).not.toBeNull()
    const n = await poolSuper.query('select count(*)::int as n from public.opcoes where grupo_id = $1', [g.id])
    expect(n.rows[0].n).toBe(2)
  })

  it('arquivar grupo já usado em pedido é permitido e o histórico continua lendo a opção', async () => {
    const g = await criarGrupo('Mistura')
    const ped = await poolSuper.query(
      `insert into public.pedidos (loja_id, codigo, status, subtotal_centavos, total_centavos)
       values ($1, 'DEL1', 'novo', 1000, 1000) returning id`,
      [m.lojaA],
    )
    const it1 = await poolSuper.query(
      `insert into public.itens_pedido (pedido_id, loja_id, nome_snapshot, preco_unitario_centavos, quantidade, total_centavos)
       values ($1, $2, 'Marmita', 1000, 1, 1000) returning id`,
      [ped.rows[0].id, m.lojaA],
    )
    await poolSuper.query(
      `insert into public.itens_pedido_opcoes (item_pedido_id, loja_id, opcao_id, grupo_nome_snapshot, nome_snapshot)
       values ($1, $2, $3, 'Mistura', 'Uma')`,
      [it1.rows[0].id, m.lojaA, g.opcoes[0]!.id],
    )
    const r = await chamar(m, m.dono, m.lojaA, 'POST', `/grupos/${g.id}/arquivar`)
    expect(r.status).toBe(200)
    const op = await poolSuper.query('select count(*)::int as n from public.itens_pedido_opcoes where opcao_id = $1', [g.opcoes[0]!.id])
    expect(op.rows[0].n).toBe(1)
  })

  it('grupo arquivado não liga a item nem volta a ser editado', async () => {
    const g = await criarGrupo('Velho')
    await chamar(m, m.dono, m.lojaA, 'POST', `/grupos/${g.id}/arquivar`)
    const cat = await chamar(m, m.dono, m.lojaA, 'POST', '/categorias', { nome: 'CatArq' })
    expect(cat.status).toBe(201)
    const it = await chamar(m, m.dono, m.lojaA, 'POST', '/itens', { categoria_id: cat.corpo.id, nome: 'X', preco_centavos: 1000 })
    expect(it.status).toBe(201)
    const lig = await chamar(m, m.dono, m.lojaA, 'PUT', `/itens/${it.corpo.id}/grupos`, {
      excecoes: [{ grupo_id: g.id, incluir: true }],
    })
    expect(lig.status).toBeGreaterThanOrEqual(400)
    const on = await chamar(m, m.dono, m.lojaA, 'PATCH', `/grupos/${g.id}`, { ativo: true })
    expect(on.status).toBe(404)
  })

  it('arquivar grupo de outra loja dá 404 e o atendente não arquiva', async () => {
    const g = await criarGrupo('Alheio')
    const outra = await chamar(m, m.donoB, m.lojaB, 'POST', `/grupos/${g.id}/arquivar`)
    expect(outra.status).toBe(404)
    const aten = await chamar(m, m.atendente, m.lojaA, 'POST', `/grupos/${g.id}/arquivar`)
    expect(aten.status).toBe(403)
  })
})
