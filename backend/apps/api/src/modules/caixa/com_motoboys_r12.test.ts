// diego-r12-002: o relatório do caixa mostra o dinheiro que está com motoboys e as corridas na rua.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { bancoAcessivel, poolSuper } from '../../../test/db'
import { montarCenarioCaixa } from '../../../test/caixa_r12'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('caixa: dinheiro com motoboys (diego-r12-002)', () => {
  let c: Awaited<ReturnType<typeof montarCenarioCaixa>>
  let caixaId = ''
  beforeAll(async () => {
    c = await montarCenarioCaixa()
    caixaId = (await c.chamar('POST', '/abrir', { saldo_inicial_centavos: 10000 })).json().id
  })
  afterAll(async () => { await c?.encerrar() })

  it('soma o dinheiro das entregas de motoboy e o que ainda está na rua', async () => {
    const motoboy = (await poolSuper.query<{ id: string }>(
      "insert into public.motoboys (loja_id, nome) values ($1, 'Diego') returning id", [c.loja])).rows[0]!.id
    const corrida = (await poolSuper.query<{ id: string }>(
      "insert into public.corridas (loja_id, motoboy_id, status, despachada_em) values ($1, $2, 'despachada', now()) returning id",
      [c.loja, motoboy])).rows[0]!.id
    await c.pedido({ total: 3200, motoboy })
    await c.pedido({ total: 3200, motoboy })
    await c.pedido({ total: 5000, motoboy, forma: 'pix' })
    await c.pedido({ total: 7000 })
    await c.pedido({ total: 3000, status: 'saiu_entrega', motoboy, corrida })
    const rel = (await c.chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.com_motoboys).toEqual({
      entregas_qtd: 2, dinheiro_entregue_centavos: 6400, na_rua_corridas_qtd: 1, na_rua_dinheiro_centavos: 3000,
    })
  })
})
