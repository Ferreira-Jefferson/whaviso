// Baixa de insumo do salão por tamanho (migration 0121): a comanda usa o multiplicador da opção
// escolhida (ficha_multiplicadores, 0114), como o pedido de delivery. 2 kg com multiplicador 2
// gasta o dobro da ficha; opção sem multiplicador vale 1.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[salao/baixa_tamanho] banco inacessivel: integracao PULADA.')

async function uma<T = { id: string }>(sql: string, params: unknown[]): Promise<T> {
  const r = await poolSuper.query(sql, params)
  return r.rows[0] as T
}

d('salao: baixa de insumo com multiplicador por tamanho (0121)', () => {
  let m: Mundo
  let item = ''
  let insumo = ''
  let kg2 = ''
  let kg1 = ''

  beforeAll(async () => {
    m = await montarMundo()
    const categoria = (await uma('insert into public.categorias (loja_id, nome) values ($1,$2) returning id', [m.A.loja, 'SalaoTamanho'])).id
    item = (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,'Feijoada',3000) returning id`,
      [m.A.loja, categoria])).id
    const grupo = (await uma(
      `insert into public.grupos_opcoes (loja_id, nome, tipo, obrigatorio, min_escolhas, max_escolhas, ordem)
       values ($1,'Tamanho','tamanho',true,1,1,0) returning id`, [m.A.loja])).id
    kg2 = (await uma('insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1,$2,$3,$4) returning id', [m.A.loja, grupo, '2 kg', 2000])).id
    kg1 = (await uma('insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1,$2,$3,$4) returning id', [m.A.loja, grupo, '1 kg', 0])).id
    await poolSuper.query('insert into public.item_grupos (item_id, grupo_id, loja_id, incluir) values ($1,$2,$3,true)', [item, grupo, m.A.loja])
    insumo = (await uma(
      `insert into public.insumos (loja_id, nome, unidade, quantidade_atual, quantidade_minima)
       values ($1,'Feijão','kg',100,0) returning id`, [m.A.loja])).id
    await poolSuper.query(
      'insert into public.fichas_tecnicas (loja_id, item_id, insumo_id, quantidade, ativo) values ($1,$2,$3,1,true)',
      [m.A.loja, item, insumo],
    )
    await poolSuper.query(
      'insert into public.ficha_multiplicadores (loja_id, item_id, opcao_id, multiplicador) values ($1,$2,$3,2)',
      [m.A.loja, item, kg2],
    )
  })
  afterAll(async () => {
    if (!m) return
    await poolSuper.query('delete from public.movimentos_insumo where loja_id = $1', [m.A.loja])
    await poolSuper.query('delete from public.ficha_multiplicadores where loja_id = $1', [m.A.loja])
    await poolSuper.query('delete from public.fichas_tecnicas where loja_id = $1', [m.A.loja])
    await encerrar(m)
  })

  const saldo = async (): Promise<number> =>
    Number((await uma<{ q: string }>('select quantidade_atual::text as q from public.insumos where id = $1', [insumo])).q)

  const fecharComanda = async (nomeMesa: string, opcao: string, quantidade: number) => {
    const mesa = (await chamar(m, m.dono, m.A.loja, 'POST', '/mesas', { nome: nomeMesa })).corpo
    const c = await chamar(m, m.dono, m.A.loja, 'POST', '/comandas', { mesa_id: mesa.id })
    const comanda = c.corpo.id as string
    const l = await chamar(m, m.dono, m.A.loja, 'POST', `/comandas/${comanda}/itens`, { item_id: item, quantidade, opcoes_ids: [opcao] })
    expect(l.status, JSON.stringify(l.corpo)).toBe(200)
    const f = await chamar(m, m.dono, m.A.loja, 'POST', `/comandas/${comanda}/fechar`, { forma_pagamento: 'pix' })
    expect(f.status, JSON.stringify(f.corpo)).toBe(200)
  }

  it('opção com multiplicador 2: 2 unidades gastam 4 da ficha de 1', async () => {
    await fecharComanda('Mesa 2kg', kg2, 2)
    expect(await saldo()).toBe(96)
  })

  it('opção sem multiplicador: vale 1 (comportamento antigo)', async () => {
    await fecharComanda('Mesa 1kg', kg1, 3)
    expect(await saldo()).toBe(93)
  })
})
