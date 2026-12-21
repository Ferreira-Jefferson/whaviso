// Forma de pagamento no Entregue (tema 8). Arquivo à parte: o limite de 60 criações por minuto
// da rota é por app, e pedidos.test.ts já usa quase tudo.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/forma_no_entregue] banco inacessivel: integracao PULADA.')

d('forma de pagamento no Entregue', () => {
  let m: Mundo
  beforeAll(async () => { m = await montarMundo() })
  afterAll(async () => { if (m) await encerrar(m) })

  const criar = async (extra: Record<string, unknown> = {}) => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, extra))
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    return r.corpo as { id: string }
  }
  const mover = (id: string, para: string) => chamar(m, m.dono, m.A.loja, 'POST', `/${id}/status`, { para })
  let motoboy: string | null = null
  /** novo -> em_preparo -> pronto, com motoboy (pedido de entrega só sai com motoboy). */
  const deixarPronto = async (id: string) => {
    expect((await mover(id, 'em_preparo')).status).toBe(200)
    expect((await mover(id, 'pronto')).status).toBe(200)
    if (!motoboy) {
      const cargo = (await poolSuper.query("select id from public.cargos where chave = 'motoboy' and loja_id is null")).rows[0].id
      const pessoa = (await poolSuper.query(
        'insert into public.pessoas (loja_id, nome, cargo_id) values ($1, $2, $3) returning id', [m.A.loja, 'Moto Teste', cargo],
      )).rows[0].id
      motoboy = (await poolSuper.query(
        'insert into public.motoboys (loja_id, nome, pessoa_id, ativo) values ($1, $2, $3, true) returning id', [m.A.loja, 'Moto Teste', pessoa],
      )).rows[0].id
    }
    await poolSuper.query('update public.pedidos set motoboy_id = $2, motoboy_nome = $3 where id = $1', [id, motoboy, 'Moto Teste'])
  }

  const entregar = (id: string, extra: Record<string, unknown> = {}) =>
    chamar(m, m.dono, m.A.loja, 'POST', `/${id}/status`, { para: 'entregue', ...extra })
  const linha = async (id: string) =>
    (await poolSuper.query('select status, forma_pagamento, troco_para_centavos, (fiado_em is not null) as fiado from public.pedidos where id = $1', [id])).rows[0]

  it('sem forma, sem fiado e sem pagamento: 422 forma_pagamento_obrigatoria e o status não muda', async () => {
    const p = await criar({ forma_pagamento: undefined })
    await deixarPronto(p.id)
    const r = await entregar(p.id)
    expect(r.status).toBe(422)
    expect(r.corpo.error.code).toBe('forma_pagamento_obrigatoria')
    expect((await linha(p.id)).status).toBe('pronto')
  })

  it('o pedido que já tem a forma entrega sem repetir o toque', async () => {
    const p = await criar({ forma_pagamento: 'pix' })
    await deixarPronto(p.id)
    expect((await entregar(p.id)).status).toBe(200)
    expect((await linha(p.id)).forma_pagamento).toBe('pix')
  })

  it('a forma escolhida no toque troca a informada e limpa o troco se não for dinheiro', async () => {
    const p = await criar({ forma_pagamento: 'dinheiro', troco_para_centavos: 10000 })
    await deixarPronto(p.id)
    expect((await entregar(p.id, { forma_pagamento: 'credito' })).status).toBe(200)
    expect(await linha(p.id)).toMatchObject({ status: 'entregue', forma_pagamento: 'credito', troco_para_centavos: null, fiado: false })
  })

  it('fiado no Entregue marca o pedido como fiado', async () => {
    const p = await criar({ forma_pagamento: undefined })
    await deixarPronto(p.id)
    expect((await entregar(p.id, { forma_pagamento: 'fiado' })).status).toBe(200)
    expect(await linha(p.id)).toMatchObject({ status: 'entregue', fiado: true })
  })

  it('em lote vale a mesma regra: sem forma o lote inteiro é recusado', async () => {
    const a = await criar({ forma_pagamento: undefined })
    const b = await criar({ forma_pagamento: 'dinheiro' })
    for (const x of [a, b]) await deixarPronto(x.id)
    const lote = (extra: Record<string, unknown>) =>
      chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [a.id, b.id], para: 'entregue', ...extra })
    const r = await lote({})
    expect(r.status).toBe(422)
    expect((await linha(b.id)).status).toBe('pronto')
    expect((await lote({ forma_pagamento: 'pix' })).status).toBe(200)
    expect((await linha(a.id)).forma_pagamento).toBe('pix')
  })
})
