// joana-r12-002: o último caixa fechado continua consultável depois de sair da tela.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { bancoAcessivel } from '../../../test/db'
import { montarCenarioCaixa } from '../../../test/caixa_r12'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('caixa: último fechado (joana-r12-002)', () => {
  let c: Awaited<ReturnType<typeof montarCenarioCaixa>>
  beforeAll(async () => { c = await montarCenarioCaixa() })
  afterAll(async () => { await c?.encerrar() })

  it('sem fechamento devolve null; depois de fechar devolve o caixa com a conferência', async () => {
    expect((await c.chamar('GET', '/ultimo-fechado')).json()).toEqual({ caixa: null })
    const id = (await c.chamar('POST', '/abrir', { saldo_inicial_centavos: 5000 })).json().id as string
    expect((await c.chamar('GET', '/ultimo-fechado')).json()).toEqual({ caixa: null })
    await c.chamar('POST', `/${id}/fechar`, { saldo_informado_centavos: 4900 })
    const r = (await c.chamar('GET', '/ultimo-fechado')).json()
    expect(r.caixa).toMatchObject({ id, status: 'fechado', saldo_calculado_centavos: 5000, diferenca_centavos: -100 })
    const outro = (await c.chamar('POST', '/abrir', { saldo_inicial_centavos: 0 })).json().id as string
    await c.chamar('POST', `/${outro}/fechar`, { saldo_informado_centavos: 0 })
    expect((await c.chamar('GET', '/ultimo-fechado')).json().caixa.id).toBe(outro)
  })
})
