// diego-r12-005: pedido entregue sem forma de pagamento não entra no total recebido como "Outro".
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { bancoAcessivel } from '../../../test/db'
import { montarCenarioCaixa } from '../../../test/caixa_r12'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('caixa: pedido sem forma de pagamento (diego-r12-005)', () => {
  let c: Awaited<ReturnType<typeof montarCenarioCaixa>>
  let caixaId = ''
  beforeAll(async () => {
    c = await montarCenarioCaixa()
    caixaId = (await c.chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id
  })
  afterAll(async () => { await c?.encerrar() })

  it('separa em "sem forma informada" e deixa fora do recebido e de Outro', async () => {
    await c.pedido({ total: 6400 })
    await c.pedido({ total: 3000, forma: null })
    await c.pedido({ total: 1000, forma: 'outro' })
    const rel = (await c.chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.sem_forma_informada).toEqual({ qtd: 1, total_centavos: 3000 })
    expect(rel.pedidos_por_forma.outro).toBe(1000)
    expect(rel.total_recebido_centavos).toBe(7400)
    expect(rel.qtd_pedidos).toBe(2)
  })
})
