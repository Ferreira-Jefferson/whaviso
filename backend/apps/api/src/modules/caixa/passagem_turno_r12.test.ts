// joana-r12-005: o relatório diz o que fica para o próximo turno (pedidos abertos e fiado em aberto).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { bancoAcessivel, poolSuper } from '../../../test/db'
import { montarCenarioCaixa } from '../../../test/caixa_r12'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('caixa: passagem de turno (joana-r12-005)', () => {
  let c: Awaited<ReturnType<typeof montarCenarioCaixa>>
  let caixaId = ''
  beforeAll(async () => {
    c = await montarCenarioCaixa()
    caixaId = (await c.chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id
  })
  afterAll(async () => { await c?.encerrar() })

  it('conta pedidos abertos sem fiado, sem entregue e sem problema, e o fiado em aberto', async () => {
    await c.pedido({ total: 3000, status: 'pronto' })
    await c.pedido({ total: 2000, status: 'em_preparo' })
    await c.pedido({ total: 9999, status: 'entregue' })
    await c.pedido({ total: 8888, status: 'problema' })
    await c.pedido({ total: 2400, status: 'pronto', fiado: true })
    const rel = (await c.chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.pedidos_abertos).toEqual({ qtd: 2, total_centavos: 5000 })
    expect(rel.pedidos_problema_abertos).toMatchObject({ qtd: 1, total_centavos: 8888 })
    // joana-r15-001: o relatório cita o código do pedido com problema.
    expect(rel.pedidos_problema_abertos.codigos).toHaveLength(1)
    expect(rel.pedidos_problema_abertos.codigos[0]).toMatch(/\S/)
    expect(rel.fiado_em_aberto_qtd).toBe(1)
    expect(rel.fiado_em_aberto_centavos).toBe(2400)
  })

  it('não conta cancelado em "fica para o próximo turno" (joana-r13-001)', async () => {
    const cancelado = await c.pedido({ total: 3000, status: 'problema' })
    await poolSuper.query(`update public.pedidos set problema_tipo = 'cancelamento' where id = $1`, [cancelado])
    const rel = (await c.chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.pedidos_problema_abertos).toMatchObject({ qtd: 1, total_centavos: 8888 })
  })
})
