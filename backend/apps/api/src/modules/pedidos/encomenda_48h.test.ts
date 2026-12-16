// Encomenda da Patrícia com 48 horas de antecedência: a borda da regra, o limite de 30 dias, o pedido
// do dia (sem data) que não é encomenda e a lista "Encomendas da semana". O sinal em Pix fica fora
// deste arquivo (assunto do sinal da encomenda).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip

const emHoras = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString()

d('encomenda 48h (Patrícia)', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
    await poolSuper.query(
      `insert into public.agendamento_config (loja_id, modo, antecedencia_min_horas, sinal_percentual)
       values ($1, '24h', 48, 50)
       on conflict (loja_id) do update set antecedencia_min_horas = 48, sinal_percentual = 50`,
      [m.A.loja],
    )
  })
  afterAll(async () => {
    if (m) {
      await poolSuper.query('delete from public.agendamento_config where loja_id = $1', [m.A.loja])
      await encerrar(m)
    }
  })

  const criar = (extra: Record<string, unknown>) =>
    chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, extra))

  it('47h59 antes é recusada com a mensagem em português; 48h01 passa', async () => {
    const cedo = await criar({ agendado_para: emHoras(47.98) })
    expect(cedo.status).toBe(422)
    expect(cedo.corpo.error.code).toBe('antecedencia_minima')
    expect(cedo.corpo.error.message).toContain('48 horas')
    const ok = await criar({ agendado_para: emHoras(48.02) })
    expect(ok.status, JSON.stringify(ok.corpo)).toBe(201)
  })

  it('data no passado e data a mais de 30 dias são recusadas', async () => {
    const passado = await criar({ agendado_para: emHoras(-2) })
    expect(passado.status).toBe(422)
    expect(passado.corpo.error.code).toBe('agendamento_no_passado')
    const longe = await criar({ agendado_para: emHoras(24 * 31) })
    expect(longe.status).toBe(422)
    expect(longe.corpo.error.code).toBe('agendamento_muito_distante')
  })

  it('pedido do dia (sem data de entrega) não é encomenda: a regra de 48h não o barra', async () => {
    const r = await criar({})
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(r.corpo.agendado_para ?? null).toBeNull()
  })

  it('a encomenda aceita aparece em "Encomendas da semana" na data dela, e o pedido do dia não', async () => {
    const quando = emHoras(72)
    const e = await criar({ agendado_para: quando })
    expect(e.status, JSON.stringify(e.corpo)).toBe(201)
    const de = new Date().toISOString().slice(0, 10)
    const ate = emHoras(24 * 6).slice(0, 10)
    const r = await chamar(m, m.dono, m.A.loja, 'GET', `/encomendas?de=${de}&ate=${ate}`)
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    const ids = r.corpo.itens.map((c: { id: string }) => c.id)
    expect(ids).toContain(e.corpo.id)
    const doDia = await criar({})
    expect(r.corpo.itens.map((c: { id: string }) => c.id)).not.toContain(doDia.corpo.id)
  })
})
