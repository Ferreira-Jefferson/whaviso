// Integração: item marcado "só por encomenda" não entra em pedido para agora (leva 9).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip

const emHoras = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString()

d('pedidos: item só por encomenda', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    if (m) {
      await poolSuper.query('delete from public.agendamento_config where loja_id = $1', [m.A.loja])
      await encerrar(m)
    }
  })

  const marcar = (valor: boolean) =>
    poolSuper.query('update public.itens set so_encomenda = $2 where id = $1', [m.A.cardapio.burger, valor])
  const criar = (extra: Record<string, unknown> = {}) => chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, extra))

  it('pedido para agora com item só por encomenda é recusado com mensagem clara', async () => {
    await marcar(true)
    const r = await criar()
    expect(r.status, JSON.stringify(r.corpo)).toBe(422)
    expect(r.corpo.error.code).toBe('item_so_encomenda')
    expect(r.corpo.error.message).toContain('Burger')
    expect(r.corpo.error.message).toContain('encomenda')
  })

  it('a encomenda com data aceita o mesmo item', async () => {
    await marcar(true)
    const r = await criar({ agendado_para: emHoras(72) })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(r.corpo.agendado_para).not.toBeNull()
  })

  it('sem a marca, o pedido para agora segue como antes', async () => {
    await marcar(false)
    const r = await criar()
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
  })

  it('repetir um pedido com item só por encomenda também é recusado', async () => {
    await marcar(false)
    const original = (await criar()).corpo
    await marcar(true)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', `/${original.id}/repetir`, {})
    expect(r.status, JSON.stringify(r.corpo)).toBe(422)
    expect(r.corpo.error.code).toBe('item_so_encomenda')
    await marcar(false)
  })
})
