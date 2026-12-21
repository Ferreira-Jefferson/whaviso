// Integração: o dinheiro do pedido vem de uma função do banco (dinheiro_do_pedido) e a api só repassa.
// Cobre a situação do pagamento, o que falta receber, o troco e o dinheiro com o motoboy.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/dinheiro] banco inacessivel: integracao PULADA.')

d('dinheiro do pedido calculado no banco', () => {
  let m: Mundo
  beforeAll(async () => { m = await montarMundo() })
  afterAll(async () => {
    if (!m) return
    await poolSuper.query('delete from public.pagamentos where loja_id = $1', [m.A.loja])
    await encerrar(m)
  })

  const criar = (extra: Record<string, unknown>) =>
    chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, extra))
  const detalhe = (id: string) => chamar(m, m.dono, m.A.loja, 'GET', `/${id}`)
  const funcao = async (id: string) =>
    (await poolSuper.query(
      'select (dinheiro_do_pedido(p)).* from public.pedidos p where p.id = $1', [id],
    )).rows[0]

  it('dinheiro com nota maior: devolve o troco e o dinheiro fica com o motoboy', async () => {
    const r = await criar({ forma_pagamento: 'dinheiro', troco_para_centavos: 10000 })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    const g = await detalhe(r.corpo.id)
    // O total do corpoPadrao é 6100.
    expect(g.corpo).toMatchObject({
      situacao_pagamento: 'a_receber', falta_receber_centavos: 6100,
      troco_centavos: 3900, dinheiro_com_motoboy_centavos: 6100,
    })
  })

  it('dinheiro sem troco: troco nulo', async () => {
    const r = await criar({ forma_pagamento: 'dinheiro' })
    const g = await detalhe(r.corpo.id)
    expect(g.corpo.troco_centavos).toBeNull()
    expect(g.corpo.dinheiro_com_motoboy_centavos).toBe(6100)
  })

  it('nota menor que o total: marca troco insuficiente e não devolve troco', async () => {
    const r = await criar({ forma_pagamento: 'dinheiro', troco_para_centavos: 10000 })
    await poolSuper.query('update public.pedidos set troco_para_centavos = 5000 where id = $1', [r.corpo.id])
    const g = await detalhe(r.corpo.id)
    expect(g.corpo).toMatchObject({ troco_insuficiente: true, troco_centavos: null })
  })

  it('fiado: o motoboy não leva dinheiro e a situação é fiado', async () => {
    const r = await criar({ fiado: true })
    const g = await detalhe(r.corpo.id)
    expect(g.corpo).toMatchObject({ situacao_pagamento: 'fiado', troco_centavos: null, dinheiro_com_motoboy_centavos: 0 })
  })

  it('pix: a confirmar sem sinal, quitado com o sinal inteiro e saldo a confirmar com sinal parcial', async () => {
    const r = await criar({ forma_pagamento: 'pix' })
    expect((await funcao(r.corpo.id)).situacao_pagamento).toBe('pix_a_confirmar')
    await poolSuper.query('update public.pedidos set sinal_centavos = 2000 where id = $1', [r.corpo.id])
    expect(await funcao(r.corpo.id)).toMatchObject({ situacao_pagamento: 'pix_saldo_a_confirmar', falta_receber_centavos: 4100 })
    await poolSuper.query('update public.pedidos set sinal_centavos = total_centavos where id = $1', [r.corpo.id])
    expect(await funcao(r.corpo.id)).toMatchObject({ situacao_pagamento: 'quitado', falta_receber_centavos: 0 })
  })

  it('pagamento online confirmado: pix pago, ou parcial quando o sinal não cobre o total', async () => {
    const r = await criar({ forma_pagamento: 'pix' })
    await poolSuper.query(
      `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos, pago_em)
       select loja_id, id, 'pago', total_centavos, now() from public.pedidos where id = $1`, [r.corpo.id],
    )
    expect(await funcao(r.corpo.id)).toMatchObject({ situacao_pagamento: 'pix_pago', falta_receber_centavos: 0 })
    await poolSuper.query('update public.pedidos set sinal_centavos = 1000 where id = $1', [r.corpo.id])
    expect(await funcao(r.corpo.id)).toMatchObject({ situacao_pagamento: 'pix_parcial', falta_receber_centavos: 5100 })
  })

  it('entregue: nada a receber', async () => {
    const r = await criar({ forma_pagamento: 'dinheiro' })
    await poolSuper.query("update public.pedidos set status = 'entregue' where id = $1", [r.corpo.id])
    expect(await funcao(r.corpo.id)).toMatchObject({ situacao_pagamento: 'quitado', falta_receber_centavos: 0 })
  })
})
