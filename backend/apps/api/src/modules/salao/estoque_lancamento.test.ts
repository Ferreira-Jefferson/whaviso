// Comanda e saldo: o lançamento não passa do estoque (somando as comandas abertas) e o fechamento que
// ficou sem saldo diz qual item falta e como resolver.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[salao/lancamento] banco inacessivel: integracao PULADA.')

async function uma<T = { id: string }>(sql: string, params: unknown[]): Promise<T> {
  return (await poolSuper.query(sql, params)).rows[0] as T
}

d('salão: saldo de estoque na comanda', () => {
  let m: Mundo
  let categoria = ''

  beforeAll(async () => {
    m = await montarMundo()
    categoria = (await uma('insert into public.categorias (loja_id, nome) values ($1,$2) returning id', [m.A.loja, 'Saldo'])).id
  })
  afterAll(async () => { if (m) await encerrar(m) })

  const comoDono = (metodo: 'GET' | 'POST', url: string, corpo?: unknown) => chamar(m, m.dono, m.A.loja, metodo, url, corpo)
  const abrir = async (nome: string): Promise<string> => {
    const mesa = (await comoDono('POST', '/mesas', { nome })).corpo
    return (await comoDono('POST', '/comandas', { mesa_id: mesa.id })).corpo.id as string
  }
  const item = async (nome: string, saldo: number) =>
    (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos, controla_estoque, quantidade_disponivel)
       values ($1,$2,$3,1000,true,$4) returning id`, [m.A.loja, categoria, nome, saldo])).id
  const lancar = (comanda: string, itemId: string, quantidade: number) =>
    comoDono('POST', `/comandas/${comanda}/itens`, { item_id: itemId, quantidade })

  it('não lança além do saldo, somando o que está em comandas abertas', async () => {
    const id = await item('Pastel', 2)
    const um = await abrir('Saldo 1')
    const dois = await abrir('Saldo 2')

    const demais = await lancar(um, id, 5)
    expect(demais.status, JSON.stringify(demais.corpo)).toBe(409)
    expect(demais.corpo.error.code).toBe('estoque_insuficiente')
    expect(demais.corpo.error.message).toContain('Pastel')

    expect((await lancar(um, id, 1)).status).toBe(200)
    const outra = await lancar(dois, id, 2)
    expect(outra.status, JSON.stringify(outra.corpo)).toBe(409)
    expect(outra.corpo.error.message).toContain('comandas abertas')
    expect((await lancar(dois, id, 1)).status).toBe(200)
  })

  it('fechamento sem saldo diz o item e a saída; depois do ajuste, fecha', async () => {
    const id = await item('Coxinha', 3)
    const comanda = await abrir('Saldo 3')
    expect((await lancar(comanda, id, 3)).status).toBe(200)
    await poolSuper.query('update public.itens set quantidade_disponivel = 1 where id = $1', [id])
    const r = await comoDono('POST', `/comandas/${comanda}/fechar`, { forma_pagamento: 'dinheiro' })
    expect(r.status, JSON.stringify(r.corpo)).toBe(409)
    expect(r.corpo.error.code).toBe('estoque_insuficiente')
    expect(r.corpo.error.message).toContain('Coxinha (comanda: 3, estoque: 1)')
    expect(r.corpo.error.message).toContain('Ajuste o estoque')

    await poolSuper.query('update public.itens set quantidade_disponivel = 3 where id = $1', [id])
    const ok = await comoDono('POST', `/comandas/${comanda}/fechar`, { forma_pagamento: 'dinheiro' })
    expect(ok.status, JSON.stringify(ok.corpo)).toBe(200)
  })
})
