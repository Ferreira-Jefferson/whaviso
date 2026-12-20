// joana-r12-001: "Fiado marcado neste turno" não soma pedido com problema e separa o que já foi pago.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { bancoAcessivel } from '../../../test/db'
import { montarCenarioCaixa } from '../../../test/caixa_r12'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('caixa: fiado marcado no turno (joana-r12-001)', () => {
  let c: Awaited<ReturnType<typeof montarCenarioCaixa>>
  let caixaId = ''
  beforeAll(async () => {
    c = await montarCenarioCaixa()
    caixaId = (await c.chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id
  })
  afterAll(async () => { await c?.encerrar() })

  it('marcado = só dívida real; quitado e em aberto aparecem separados', async () => {
    await c.pedido({ total: 2400, fiado: true })
    await c.pedido({ total: 2400, fiado: true, baixa: true })
    await c.pedido({ total: 2400, fiado: true, status: 'problema' })
    const rel = (await c.chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.fiado_marcado_centavos).toBe(4800)
    expect(rel.fiado_marcado_quitado_centavos).toBe(2400)
    expect(rel.fiado_em_aberto_centavos).toBe(2400)
    expect(rel.fiado_em_aberto_qtd).toBe(1)
  })
})
