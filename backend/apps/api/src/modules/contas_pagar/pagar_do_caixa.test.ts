// Tema 33: pagar a conta com o dinheiro do caixa grava a sangria no caixa aberto, numa ação só.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip

d('contas_pagar: pagar com dinheiro do caixa (tema 33)', () => {
  let m: Mundo
  let fornecedorId = ''
  let caixaId = ''

  const novaConta = async (valor: number, descricao = 'Gás do mês') =>
    (await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao, valor_centavos: valor,
      vencimento: '2026-11-10', competencia: '2026-11-01',
    })).corpo.id as string
  const sangrias = async () =>
    (await poolSuper.query<{ valor_centavos: number; motivo: string; forma_pagamento: string | null }>(
      "select valor_centavos, motivo, forma_pagamento from public.movimentos_caixa where loja_id = $1 and tipo = 'sangria' order by criado_em",
      [m.A.loja],
    )).rows
  const abrirCaixa = async () => {
    caixaId = (await poolSuper.query<{ id: string }>(
      'insert into public.caixas (loja_id, aberto_por_user_id, saldo_inicial_centavos) values ($1, $2, 0) returning id',
      [m.A.loja, m.dono],
    )).rows[0]!.id
  }
  const fecharCaixa = () => poolSuper.query(
    "update public.caixas set status = 'fechado', fechado_por_user_id = $2, fechado_em = now(), saldo_informado_centavos = 0, saldo_calculado_centavos = 0, diferenca_centavos = 0 where id = $1",
    [caixaId, m.dono],
  )

  beforeAll(async () => {
    m = await montarMundo()
    fornecedorId = (await chamar(m, m.dono, m.A.loja, 'POST', '', { nome: 'Fornecedor Caixa' })).corpo.id as string
  })
  afterAll(async () => {
    if (m) {
      await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [m.A.loja]).catch(() => {})
      await poolSuper.query('delete from public.caixas where loja_id = $1', [m.A.loja]).catch(() => {})
      await encerrar(m)
    }
  })

  it('com o caixa fechado: 409 caixa_fechado e a conta continua a pagar, sem sangria', async () => {
    const id = await novaConta(7_000)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${id}/pagar`, { valor_centavos: 7_000, saiu_do_caixa: true })
    expect(r.status).toBe(409)
    expect(r.corpo.error.code).toBe('caixa_fechado')
    const conta = (await chamar(m, m.dono, m.A.loja, 'GET', '/contas?status=a_pagar')).corpo.itens as { id: string }[]
    expect(conta.some((c) => c.id === id)).toBe(true)
    expect(await sangrias()).toEqual([])
  })

  it('com o caixa aberto: paga a conta e grava a sangria com o nome da conta, uma vez só', async () => {
    await abrirCaixa()
    const id = await novaConta(7_000)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${id}/pagar`, { valor_centavos: 7_000, saiu_do_caixa: true })
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.status).toBe('pago')
    expect(await sangrias()).toEqual([{ valor_centavos: 7_000, motivo: 'Conta paga: Gás do mês', forma_pagamento: null }])
    // Repetir não grava outra sangria.
    expect((await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${id}/pagar`, { valor_centavos: 7_000, saiu_do_caixa: true })).status).toBe(200)
    expect(await sangrias()).toHaveLength(1)
  })

  it('a sangria nasce no caixa aberto (entra na conta do dinheiro esperado)', async () => {
    const id = await novaConta(2_500, 'Embalagens')
    await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${id}/pagar`, { valor_centavos: 2_500, saiu_do_caixa: true })
    const r = await poolSuper.query<{ total: number }>(
      "select sum(valor_centavos)::int as total from public.movimentos_caixa where caixa_id = $1 and tipo = 'sangria'",
      [caixaId],
    )
    expect(r.rows[0]!.total).toBe(9_500)
  })

  it('valor divergente: 409 total_divergente e nada é gravado', async () => {
    const antes = (await sangrias()).length
    const id = await novaConta(3_000)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${id}/pagar`, { valor_centavos: 3_100, saiu_do_caixa: true })
    expect(r.status).toBe(409)
    expect(r.corpo.error.code).toBe('total_divergente')
    expect(await sangrias()).toHaveLength(antes)
  })

  it('sem marcar "Saiu do caixa": paga a conta e não mexe no caixa', async () => {
    const antes = (await sangrias()).length
    const id = await novaConta(1_200)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${id}/pagar`, { valor_centavos: 1_200 })
    expect(r.status).toBe(200)
    expect(await sangrias()).toHaveLength(antes)
    await fecharCaixa()
  })
})
