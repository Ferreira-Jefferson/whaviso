// Item "só por encomenda" não entra na comanda do salão (consumo na hora). Leva 9.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip

d('salao: item só por encomenda', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    if (m) await encerrar(m)
  })

  it('recusa o item marcado e aceita o mesmo item depois de desmarcar', async () => {
    const cat = (await poolSuper.query('insert into public.categorias (loja_id, nome) values ($1,$2) returning id', [m.A.loja, 'Bolos'])).rows[0].id
    const item = (await poolSuper.query(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos, so_encomenda) values ($1,$2,'Bolo de festa',9000,true) returning id`,
      [m.A.loja, cat])).rows[0].id as string
    const mesa = (await chamar(m, m.dono, m.A.loja, 'POST', '/mesas', { nome: 'Mesa encomenda' })).corpo
    const comanda = (await chamar(m, m.dono, m.A.loja, 'POST', '/comandas', { mesa_id: mesa.id })).corpo.id as string

    const r = await chamar(m, m.dono, m.A.loja, 'POST', `/comandas/${comanda}/itens`, { item_id: item, quantidade: 1, opcoes_ids: [] })
    expect(r.status).toBe(422)
    expect(r.corpo.error.code).toBe('item_so_encomenda')
    expect(r.corpo.error.message).toContain('Bolo de festa')

    await poolSuper.query('update public.itens set so_encomenda = false where id = $1', [item])
    const ok = await chamar(m, m.dono, m.A.loja, 'POST', `/comandas/${comanda}/itens`, { item_id: item, quantidade: 1, opcoes_ids: [] })
    expect(ok.status, JSON.stringify(ok.corpo)).toBe(200)
  })
})
