// Integração: o quadro, as encomendas e o detalhe do pedido trazem a marca de cliente suspeito.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip

d('pedidos: cliente suspeito', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    if (m) await encerrar(m)
  })

  const marcar = (valor: boolean, motivo: string | null = null) =>
    poolSuper.query('update public.clientes set suspeito = $2, suspeito_motivo = $3 where id = $1', [m.A.cliente, valor, motivo])

  it('cliente normal: card e detalhe saem sem alerta', async () => {
    await marcar(false)
    const p = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A))
    expect(p.status, JSON.stringify(p.corpo)).toBe(201)
    expect(p.corpo).toMatchObject({ cliente_suspeito: false, cliente_suspeito_motivo: null })
    const k = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo')
    expect(k.corpo.colunas.novo.itens[0]).toMatchObject({ cliente_suspeito: false, cliente_suspeito_motivo: null })
  })

  it('cliente suspeito: quadro, encomendas e detalhe mostram a marca e o motivo', async () => {
    const p = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A))
    const enc = await chamar(
      m, m.dono, m.A.loja, 'POST', '/',
      corpoPadrao(m.A, { agendado_para: new Date(Date.now() + 72 * 3_600_000).toISOString() }),
    )
    await marcar(true, 'Comprovante de outro dia')
    const k = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo')
    for (const card of k.corpo.colunas.novo.itens) {
      expect(card).toMatchObject({ cliente_suspeito: true, cliente_suspeito_motivo: 'Comprovante de outro dia' })
    }
    const det = await chamar(m, m.dono, m.A.loja, 'GET', `/${p.corpo.id}`)
    expect(det.corpo).toMatchObject({ cliente_suspeito: true, cliente_suspeito_motivo: 'Comprovante de outro dia' })
    const hoje = new Date().toISOString().slice(0, 10)
    const fim = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
    const e = await chamar(m, m.dono, m.A.loja, 'GET', `/encomendas?de=${hoje}&ate=${fim}`)
    const card = e.corpo.itens.find((i: { id: string }) => i.id === enc.corpo.id)
    expect(card).toMatchObject({ cliente_suspeito: true })
    await marcar(false)
  })
})
