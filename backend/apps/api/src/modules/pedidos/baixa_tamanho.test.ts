// Baixa de insumo por tamanho (migration 0114): o multiplicador da opcao escolhida escala a ficha.
// 2 kg com multiplicador 2 gasta o dobro; sem multiplicador (ou sem opcao) a ficha vale como esta.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/baixa_tamanho] banco inacessivel: integracao PULADA.')

d('baixa de insumo com multiplicador por tamanho (0114)', () => {
  let m: Mundo
  let insumo = ''

  beforeAll(async () => {
    m = await montarMundo()
    const c = m.A.cardapio
    insumo = (await poolSuper.query<{ id: string }>(
      `insert into public.insumos (loja_id, nome, unidade, quantidade_atual, quantidade_minima)
       values ($1,'Farinha','kg',100,0) returning id`, [m.A.loja])).rows[0]!.id
    await poolSuper.query(
      'insert into public.fichas_tecnicas (loja_id, item_id, insumo_id, quantidade, ativo) values ($1,$2,$3,1,true)',
      [m.A.loja, c.burger, insumo],
    )
    await poolSuper.query(
      'insert into public.ficha_multiplicadores (loja_id, item_id, opcao_id, multiplicador) values ($1,$2,$3,2)',
      [m.A.loja, c.burger, c.grande],
    )
  })
  afterAll(async () => {
    if (!m) return
    await poolSuper.query('delete from public.movimentos_insumo where loja_id = $1', [m.A.loja])
    await poolSuper.query('delete from public.ficha_multiplicadores where loja_id = $1', [m.A.loja])
    await poolSuper.query('delete from public.fichas_tecnicas where loja_id = $1', [m.A.loja])
    await poolSuper.query('delete from public.movimentos_item_estoque where loja_id = $1', [m.A.loja])
    await encerrar(m)
  })

  const saldo = async (): Promise<number> =>
    Number((await poolSuper.query<{ q: string }>('select quantidade_atual::text as q from public.insumos where id = $1', [insumo])).rows[0]!.q)

  const pedir = async (opcao: string, quantidade: number) => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/', {
      cliente_id: m.A.cliente, modalidade: 'retirada', taxa_entrega_centavos: 0,
      itens: [{ item_id: m.A.cardapio.burger, quantidade, opcoes_ids: [opcao] }],
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
  }

  it('opcao com multiplicador 2: 2 unidades gastam 4 da ficha de 1', async () => {
    await pedir(m.A.cardapio.grande, 2)
    expect(await saldo()).toBe(96)
  })

  it('opcao sem multiplicador: vale 1 (comportamento antigo)', async () => {
    await pedir(m.A.cardapio.pequena, 3)
    expect(await saldo()).toBe(93)
  })
})
