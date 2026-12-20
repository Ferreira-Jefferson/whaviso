// Cartão do pedido: diz se o Pix já foi pago (cida r14, P3). `pago_online` vem de public.pagamentos.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip

d('pedidos: cartão mostra se o Pix foi pago', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    if (m) {
      await poolSuper.query('delete from public.pagamentos where loja_id = $1', [m.A.loja])
      await encerrar(m)
    }
  })

  const criar = async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { forma_pagamento: 'pix' }))
    expect(r.status).toBe(201)
    return r.corpo.id as string
  }
  const pagamento = (pedido: string, status: 'pago' | 'pendente') =>
    poolSuper.query(
      `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos, pago_em)
       values ($1, $2, $3::status_pagamento, 500, case when $3 = 'pago' then now() end)`,
      [m.A.loja, pedido, status],
    )
  const card = async (id: string) => {
    const k = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo')
    expect(k.status).toBe(200)
    return (k.corpo.colunas.novo.itens as Array<{ id: string; pago_online: boolean }>).find((c) => c.id === id)!
  }

  it('sem pagamento ou com Pix pendente: pago_online é false; com Pix pago: true', async () => {
    const semPagamento = await criar()
    const pendente = await criar()
    const pago = await criar()
    await pagamento(pendente, 'pendente')
    await pagamento(pago, 'pendente')
    await pagamento(pago, 'pago')
    expect((await card(semPagamento)).pago_online).toBe(false)
    expect((await card(pendente)).pago_online).toBe(false)
    expect((await card(pago)).pago_online).toBe(true)
  })
})
