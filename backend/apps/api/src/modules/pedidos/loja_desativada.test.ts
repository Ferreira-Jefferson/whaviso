// Integração: loja desativada pelo dono ou suspensa pela plataforma não cria pedido novo pelo painel.
// Pedido que já existe continua andando.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/loja_desativada] banco inacessivel: integracao PULADA.')

d('loja desativada ou suspensa', () => {
  let m: Mundo
  beforeAll(async () => { m = await montarMundo() })
  afterAll(async () => { if (m) await encerrar(m) })

  const criar = () => chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, {}))
  const contar = async () =>
    (await poolSuper.query<{ n: number }>('select count(*)::int as n from public.pedidos where loja_id = $1', [m.A.loja])).rows[0]!.n
  const religar = () => poolSuper.query('update public.lojas set ativo = true, suspensa = false where id = $1', [m.A.loja])

  it('suspensa: recusa pedido novo (409 loja_desativada) e o pedido aberto ainda avança', async () => {
    const aberto = await criar()
    expect(aberto.status, JSON.stringify(aberto.corpo)).toBe(201)
    await poolSuper.query('update public.lojas set suspensa = true where id = $1', [m.A.loja])
    try {
      const antes = await contar()
      const r = await criar()
      expect(r.status, JSON.stringify(r.corpo)).toBe(409)
      expect(r.corpo.error.code).toBe('loja_desativada')
      expect(await contar()).toBe(antes)
      const andou = await chamar(m, m.dono, m.A.loja, 'POST', `/${aberto.corpo.id}/status`, { para: 'em_preparo' })
      expect(andou.status, JSON.stringify(andou.corpo)).toBe(200)
    } finally {
      await religar()
    }
  })

  it('desativada: nenhum pedido novo é criado', async () => {
    await poolSuper.query('update public.lojas set ativo = false where id = $1', [m.A.loja])
    try {
      const antes = await contar()
      const r = await criar()
      expect(r.status).toBeGreaterThanOrEqual(400)
      expect(await contar()).toBe(antes)
    } finally {
      await religar()
    }
  })
})
