// Integração: lista e detalhe da conversa trazem a marca de cliente suspeito.
import { describe, it, expect } from 'vitest'
import { bancoAcessivel, poolSuper } from '../../../test/db'
import { criarHarness, bearer } from './tests/harness'
import { criarCliente, criarConversa } from './tests/fixtures'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('conversas: cliente suspeito', () => {
  const h = criarHarness()
  it('lista e detalhe mostram a marca; cliente normal segue sem alerta', async () => {
    const m = await h.novo()
    const ruim = await criarCliente(m.lojaId, 'Golpista')
    const bom = await criarCliente(m.lojaId, 'Cliente Bom')
    await poolSuper.query(`update public.clientes set suspeito = true, suspeito_motivo = 'Endereço alheio' where id = $1`, [ruim.id])
    const cr = await criarConversa(m, ruim.id, { status: 'humano' })
    const cb = await criarConversa(m, bom.id, { status: 'humano' })
    await h.montar()
    const lista = (await h.app.inject({ method: 'GET', url: '/v1/conversas', headers: bearer(m.userId) })).json()
    const por = (id: string) => lista.itens.find((i: { id: string }) => i.id === id)
    expect(por(cr)).toMatchObject({ cliente_suspeito: true, cliente_suspeito_motivo: 'Endereço alheio' })
    expect(por(cb)).toMatchObject({ cliente_suspeito: false, cliente_suspeito_motivo: null })
    const det = (await h.app.inject({ method: 'GET', url: `/v1/conversas/${cr}`, headers: bearer(m.userId) })).json()
    expect(det).toMatchObject({ cliente_suspeito: true, cliente_suspeito_motivo: 'Endereço alheio' })
  })
})
