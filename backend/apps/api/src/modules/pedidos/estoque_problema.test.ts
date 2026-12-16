// Estoque certo quando o pedido dá problema (kenji-l8-estoque-volta). A baixa vem do trigger do
// banco (migrations 0055/0114/0138). Ir para problema devolve item e insumo uma vez. Voltar à
// operação (retomar ou Mover livre) baixa de novo. Nunca devolve duas vezes.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip

d('estoque devolvido quando o pedido vai para problema', () => {
  let m: Mundo
  let insumo = ''
  beforeAll(async () => {
    m = await montarMundo()
    const burger = m.A.cardapio.burger
    await poolSuper.query('update public.itens set controla_estoque = true, quantidade_disponivel = 100 where id = $1', [burger])
    insumo = (await poolSuper.query(
      `insert into public.insumos (loja_id, nome, unidade, quantidade_atual, quantidade_minima)
       values ($1,'Carne','kg',200,0) returning id`, [m.A.loja],
    )).rows[0].id
    await poolSuper.query(
      'insert into public.fichas_tecnicas (loja_id, item_id, insumo_id, quantidade, ativo) values ($1,$2,$3,3,true)',
      [m.A.loja, burger, insumo],
    )
  })
  afterAll(async () => {
    if (!m) return
    await poolSuper.query('delete from public.movimentos_insumo where loja_id = $1', [m.A.loja]).catch(() => {})
    await poolSuper.query('delete from public.movimentos_item_estoque where loja_id = $1', [m.A.loja]).catch(() => {})
    await encerrar(m)
  })

  const criar = async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A))
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    return r.corpo.id as string
  }
  const mover = (id: string, para: string, motivo?: string) =>
    chamar(m, m.dono, m.A.loja, 'POST', `/${id}/status`, motivo ? { para, motivo } : { para })
  const saldoItem = async () =>
    Number((await poolSuper.query('select quantidade_disponivel as q from public.itens where id = $1', [m.A.cardapio.burger])).rows[0].q)
  const saldoInsumo = async () =>
    Number((await poolSuper.query('select quantidade_atual::text as q from public.insumos where id = $1', [insumo])).rows[0].q)

  it('problema devolve item e insumo; Mover livre de volta baixa de novo; ida e volta repetidas não duplicam', async () => {
    const i0 = await saldoItem(), s0 = await saldoInsumo()
    const id = await criar()
    expect(await saldoItem()).toBe(i0 - 2)
    expect(await saldoInsumo()).toBeCloseTo(s0 - 6, 3)

    expect((await mover(id, 'problema', 'cliente desistiu')).status).toBe(200)
    expect(await saldoItem()).toBe(i0)
    expect(await saldoInsumo()).toBeCloseTo(s0, 3)

    // Mover livre: volta a uma etapa que não é "novo".
    expect((await mover(id, 'em_preparo')).status).toBe(200)
    expect(await saldoItem()).toBe(i0 - 2)
    expect(await saldoInsumo()).toBeCloseTo(s0 - 6, 3)

    // Segue na operação: nenhuma baixa extra.
    expect((await mover(id, 'pronto')).status).toBe(200)
    expect(await saldoItem()).toBe(i0 - 2)

    expect((await mover(id, 'problema', 'refeição errada')).status).toBe(200)
    expect(await saldoItem()).toBe(i0)
    expect(await saldoInsumo()).toBeCloseTo(s0, 3)

    // Volta para "novo" (Mover livre) também baixa de novo.
    expect((await mover(id, 'novo')).status).toBe(200)
    expect(await saldoItem()).toBe(i0 - 2)
    expect(await saldoInsumo()).toBeCloseTo(s0 - 6, 3)

    const mov = (await poolSuper.query(
      `select tipo, ciclo from public.movimentos_item_estoque where pedido_id = $1 order by ciclo, tipo`, [id],
    )).rows
    expect(mov.filter((x) => x.tipo === 'venda').map((x) => x.ciclo)).toEqual([1, 2, 3])
    expect(mov.filter((x) => x.tipo === 'entrada').map((x) => x.ciclo)).toEqual([1, 2])
  })

  it('problema repetido (já em problema) não devolve duas vezes', async () => {
    const i0 = await saldoItem(), s0 = await saldoInsumo()
    const id = await criar()
    expect((await mover(id, 'problema', 'a')).status).toBe(200)
    expect(await saldoItem()).toBe(i0)
    // O mesmo estado de novo, direto no banco, não devolve nada.
    await poolSuper.query("update public.pedidos set problema_motivo = 'b' where id = $1", [id])
    await poolSuper.query("update public.pedidos set status = 'problema' where id = $1", [id])
    expect(await saldoItem()).toBe(i0)
    expect(await saldoInsumo()).toBeCloseTo(s0, 3)
    expect((await poolSuper.query(
      `select count(*)::int as n from public.movimentos_insumo where pedido_id = $1 and tipo = 'entrada'`, [id],
    )).rows[0].n).toBe(1)
  })

  it('pedido entregue que vira problema depois também devolve', async () => {
    const i0 = await saldoItem()
    const id = await criar()
    await poolSuper.query("update public.pedidos set status = 'entregue', entregue_em = now() where id = $1", [id])
    expect(await saldoItem()).toBe(i0 - 2)
    expect((await mover(id, 'problema', 'não chegou')).status).toBe(200)
    expect(await saldoItem()).toBe(i0)
  })
})
