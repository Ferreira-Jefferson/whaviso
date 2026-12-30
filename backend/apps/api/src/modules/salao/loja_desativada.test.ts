// Integração: loja suspensa não abre comanda nova; a comanda que já está aberta continua e fecha.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[salao/loja_desativada] banco inacessivel: integracao PULADA.')

d('salão com a loja suspensa', () => {
  let m: Mundo
  beforeAll(async () => { m = await montarMundo() })
  afterAll(async () => { if (m) await encerrar(m) })

  const comoDono = (metodo: 'GET' | 'POST', url: string, corpo?: unknown) => chamar(m, m.dono, m.A.loja, metodo, url, corpo)

  it('recusa comanda nova e deixa fechar a aberta', async () => {
    const um = (await comoDono('POST', '/mesas', { nome: 'Mesa 1' })).corpo
    const dois = (await comoDono('POST', '/mesas', { nome: 'Mesa 2' })).corpo
    const aberta = await comoDono('POST', '/comandas', { mesa_id: um.id })
    expect(aberta.status, JSON.stringify(aberta.corpo)).toBe(201)
    await poolSuper.query('update public.lojas set suspensa = true where id = $1', [m.A.loja])
    try {
      const r = await comoDono('POST', '/comandas', { mesa_id: dois.id })
      expect(r.status, JSON.stringify(r.corpo)).toBe(409)
      expect(r.corpo.error.code).toBe('loja_desativada')
      const fechada = await comoDono('POST', `/comandas/${aberta.corpo.id}/fechar`, {})
      expect(fechada.status, JSON.stringify(fechada.corpo)).toBeLessThan(500)
    } finally {
      await poolSuper.query('update public.lojas set suspensa = false where id = $1', [m.A.loja])
    }
  })
})
