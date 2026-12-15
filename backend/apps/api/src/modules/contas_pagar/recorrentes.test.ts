// Conta fixa que repete todo mês (patricia-r5-001): lança uma vez, o sistema cria os meses, sem
// duplicar, e "parar de repetir" muda o estado (não apaga nada).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip
if (!online) console.warn('[contas_pagar/recorrentes] banco inacessivel: integracao PULADA.')

const diasAtras = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

d('contas_pagar: conta fixa que repete', () => {
  let m: Mundo
  let fornecedorId = ''

  const lista = async (descricao: string) => {
    const r = await chamar(m, m.dono, m.A.loja, 'GET', '/contas')
    expect(r.status).toBe(200)
    return (r.corpo.itens as Array<{ descricao: string; vencimento: string; repete_mensal: boolean; recorrencia_id?: string }>)
      .filter((c) => c.descricao === descricao)
  }

  beforeAll(async () => {
    m = await montarMundo()
    fornecedorId = (await chamar(m, m.dono, m.A.loja, 'POST', '', { nome: 'Imobiliária' })).corpo.id as string
  })
  afterAll(async () => {
    if (m) await encerrar(m)
  })

  it('repetir sem vencimento: 422 pedindo a data do primeiro vencimento', async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Aluguel sem data', valor_centavos: 450_000, repetir: 'mensal',
    })
    expect(r.status).toBe(422)
    expect(r.corpo.error.code).toBe('vencimento_obrigatorio')
  })

  it('lança uma vez: o sistema cria um mês por vencimento até o próximo, sem duplicar ao listar de novo', async () => {
    const inicio = diasAtras(75)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Aluguel', valor_centavos: 450_000,
      vencimento: inicio, repetir: 'mensal',
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(r.corpo).toMatchObject({ vencimento: inicio, repete_mensal: true, status: 'a_pagar' })

    const a = await lista('Aluguel')
    expect(a.length).toBeGreaterThanOrEqual(3)
    const venc = a.map((c) => c.vencimento).sort()
    expect(new Set(venc).size).toBe(venc.length)
    expect(venc[0]).toBe(inicio)
    for (const c of a) expect(c.repete_mensal).toBe(true)
    // Mesmo dia do mês (ou o último, em mês curto).
    const dia = Number(inicio.slice(8))
    for (const v of venc) expect(Number(v.slice(8))).toBeLessThanOrEqual(dia)

    const b = await lista('Aluguel')
    expect(b.length).toBe(a.length)
  })

  it('parar de repetir: a conta continua, deixa de ser criada e o estado muda (sem DELETE)', async () => {
    const inicio = diasAtras(75)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Gás', valor_centavos: 38_000,
      vencimento: inicio, repetir: 'mensal',
    })
    const parou = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${r.corpo.id}/parar-repeticao`)
    expect(parou.status, JSON.stringify(parou.corpo)).toBe(200)
    expect(parou.corpo.repete_mensal).toBe(false)

    const a = await lista('Gás')
    expect(a).toHaveLength(1) // só a primeira; os meses seguintes não nasceram
    expect(a[0]!.repete_mensal).toBe(false)

    const de_novo = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${r.corpo.id}/parar-repeticao`)
    expect(de_novo.status).toBe(422)
    expect(de_novo.corpo.error.code).toBe('conta_sem_repeticao')
  })

  it('conta avulsa não repete e "parar" nela dá 422', async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Avulsa', valor_centavos: 1000, vencimento: diasAtras(75),
    })
    expect(r.corpo.repete_mensal).toBe(false)
    expect((await lista('Avulsa')).length).toBe(1)
    const p = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${r.corpo.id}/parar-repeticao`)
    expect(p.status).toBe(422)
  })

  it('a repetição é da loja: outra loja não vê nem para a conta', async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Boleto', valor_centavos: 5000,
      vencimento: diasAtras(10), repetir: 'mensal',
    })
    const p = await chamar(m, m.dono, m.B.loja, 'POST', `/contas/${r.corpo.id}/parar-repeticao`)
    expect(p.status).toBe(404)
  })
})
