// Integracao: encomenda (data de entrega, antecedencia minima da loja, sinal) e dados do card.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/encomenda] banco inacessivel: integracao PULADA.')

const emHoras = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString()

d('encomenda: antecedencia minima e sinal', () => {
  let m: Mundo
  beforeAll(async () => { m = await montarMundo() })
  afterAll(async () => {
    if (m) {
      await poolSuper.query('delete from public.agendamento_config where loja_id = $1', [m.A.loja])
      await encerrar(m)
    }
  })

  const criar = (extra: Record<string, unknown>) =>
    chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, extra))
  const regra = (horas: number | null, pct: number | null) =>
    poolSuper.query(
      `insert into public.agendamento_config (loja_id, modo, antecedencia_min_horas, sinal_percentual)
       values ($1, '24h', $2, $3)
       on conflict (loja_id) do update set antecedencia_min_horas = $2, sinal_percentual = $3`,
      [m.A.loja, horas, pct],
    )

  it('sem regra na loja: aceita encomenda e devolve data e sinal', async () => {
    const quando = emHoras(5)
    const r = await criar({ agendado_para: quando, sinal_centavos: 2000 })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(new Date(r.corpo.agendado_para).getTime()).toBe(new Date(quando).getTime())
    expect(r.corpo.sinal_centavos).toBe(2000)
  })

  it('recusa encomenda abaixo da antecedencia minima da loja', async () => {
    await regra(48, 50)
    const cedo = await criar({ agendado_para: emHoras(24) })
    expect(cedo.status).toBe(422)
    expect(cedo.corpo.error.code).toBe('antecedencia_minima')
    expect(cedo.corpo.error.message).toContain('48 horas')
    const ok = await criar({ agendado_para: emHoras(72) })
    expect(ok.status, JSON.stringify(ok.corpo)).toBe(201)
  })

  it('a antecedencia de uma loja nao vale para outra', async () => {
    await regra(48, null)
    const r = await chamar(m, m.donoB, m.B.loja, 'POST', '/', corpoPadrao(m.B, { agendado_para: emHoras(2) }))
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
  })

  it('sinal maior que o total e sinal sem data sao recusados', async () => {
    const alto = await criar({ agendado_para: emHoras(72), sinal_centavos: 99_999_999 })
    expect(alto.status).toBe(422)
    expect(alto.corpo.error.code).toBe('sinal_maior_que_total')
    const semData = await criar({ sinal_centavos: 1000 })
    expect(semData.status).toBe(422)
    expect(semData.corpo.error.code).toBe('sinal_sem_encomenda')
  })

  it('registra o sinal depois e o card traz pagamento, itens e data', async () => {
    await regra(null, null)
    const r = await criar({ agendado_para: emHoras(30), forma_pagamento: 'dinheiro', troco_para_centavos: 10000, observacao: 'Sem cebola' })
    expect(r.status).toBe(201)
    const s = await chamar(m, m.dono, m.A.loja, 'POST', `/${r.corpo.id}/sinal`, { sinal_centavos: 3000 })
    expect(s.status, JSON.stringify(s.corpo)).toBe(200)
    expect(s.corpo.sinal_centavos).toBe(3000)

    const sem = await chamar(m, m.dono, m.A.loja, 'POST', `/${r.corpo.id}/sinal`, { sinal_centavos: 99_999_999 })
    expect(sem.status).toBe(422)

    const kan = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo')
    const card = kan.corpo.colunas.novo.itens.find((c: { id: string }) => c.id === r.corpo.id)
    expect(card).toMatchObject({ forma_pagamento: 'dinheiro', troco_para_centavos: 10000, observacao: 'Sem cebola', sinal_centavos: 3000 })
    expect(card.itens.length).toBeGreaterThan(0)
    expect(card.agendado_para).not.toBeNull()
  })

  it('guarda a forma e a data do sinal (padrão dinheiro) e limpa quando o sinal volta a zero', async () => {
    await regra(null, null)
    const lido = (id: string) =>
      poolSuper.query<{ sinal_forma: string | null; sinal_em: Date | null }>(
        'select sinal_forma, sinal_em from public.pedidos where id = $1', [id]).then((q) => q.rows[0]!)
    const r = await criar({ agendado_para: emHoras(30), sinal_centavos: 1000 })
    expect(r.status).toBe(201)
    expect(await lido(r.corpo.id)).toMatchObject({ sinal_forma: 'dinheiro' })

    const pix = await chamar(m, m.dono, m.A.loja, 'POST', `/${r.corpo.id}/sinal`, { sinal_centavos: 2000, sinal_forma: 'pix' })
    expect(pix.status, JSON.stringify(pix.corpo)).toBe(200)
    const depois = await lido(r.corpo.id)
    expect(depois.sinal_forma).toBe('pix')
    expect(depois.sinal_em).not.toBeNull()

    const zero = await chamar(m, m.dono, m.A.loja, 'POST', `/${r.corpo.id}/sinal`, { sinal_centavos: 0 })
    expect(zero.status).toBe(200)
    expect(await lido(r.corpo.id)).toEqual({ sinal_forma: null, sinal_em: null })
  })

  it('a encomenda cancelada sai da lista da semana (patricia-r15-001)', async () => {
    await regra(null, null)
    const r = await criar({ agendado_para: emHoras(30), sinal_centavos: 1000 })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    const de = new Date().toISOString().slice(0, 10)
    const ate = emHoras(24 * 6).slice(0, 10)
    const ids = async () =>
      (await chamar(m, m.dono, m.A.loja, 'GET', `/encomendas?de=${de}&ate=${ate}`)).corpo.itens.map((c: { id: string }) => c.id)
    expect(await ids()).toContain(r.corpo.id)
    const c = await chamar(m, m.dono, m.A.loja, 'POST', `/${r.corpo.id}/status`, { para: 'problema', cancelamento: true, motivo: 'Cliente desistiu' })
    expect(c.status, JSON.stringify(c.corpo)).toBe(200)
    expect(await ids()).not.toContain(r.corpo.id)
  })

  it('lista as encomendas da semana por data de entrega', async () => {
    const de = new Date().toISOString().slice(0, 10)
    const ate = emHoras(24 * 6).slice(0, 10)
    const r = await chamar(m, m.dono, m.A.loja, 'GET', `/encomendas?de=${de}&ate=${ate}`)
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.itens.length).toBeGreaterThan(0)
    const horas = r.corpo.itens.map((c: { agendado_para: string }) => c.agendado_para)
    expect([...horas].sort()).toEqual(horas)
    const inv = await chamar(m, m.dono, m.A.loja, 'GET', `/encomendas?de=${ate}&ate=${de}`)
    expect(inv.status).toBe(422)
  })
})
