// Fase 3 das personas (V8): conta fixa do cadastro ao pagamento, e quem enxerga o financeiro de qual loja.
// Kenji: fornecedor, conta que repete, parar de repetir; o gerente de uma loja nao ve o financeiro da outra.
// Patricia: pagar a conta do mes e ver a seguinte na lista, sem duplicar.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarLoja, poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip
if (!online) console.warn('[contas_pagar/fase3] banco inacessivel: integracao PULADA.')

const diasAtras = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

type ContaLista = { id: string; descricao: string; vencimento: string; status: string; repete_mensal: boolean }

d('contas a pagar: conta fixa e acesso por loja (fase 3)', () => {
  let m: Mundo
  let fornecedorId = ''
  let lojaIrma = ''

  const contas = async (descricao: string, user = m.dono, loja = m.A.loja) => {
    const r = await chamar(m, user, loja, 'GET', '/contas')
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    return (r.corpo.itens as ContaLista[]).filter((c) => c.descricao === descricao)
  }

  beforeAll(async () => {
    m = await montarMundo()
    const conta = (await poolSuper.query<{ conta_id: string }>('select conta_id from public.lojas where id = $1', [m.A.loja])).rows[0]!.conta_id
    lojaIrma = await criarLoja(conta)
    const f = await chamar(m, m.dono, m.A.loja, 'POST', '', { nome: 'Fornecedor de chocolate', telefone: '+5511988887777' })
    expect(f.status, JSON.stringify(f.corpo)).toBe(201)
    fornecedorId = f.corpo.id as string
  })
  afterAll(async () => {
    if (m) {
      await poolSuper.query('delete from public.eventos where loja_id = $1', [lojaIrma])
      await encerrar(m)
    }
  })

  it('kenji: cadastra o fornecedor, lança a conta que repete e para de repetir; nada some', async () => {
    const inicio = diasAtras(40)
    const nova = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Aluguel da cozinha', valor_centavos: 250_000,
      vencimento: inicio, repetir: 'mensal',
    })
    expect(nova.status, JSON.stringify(nova.corpo)).toBe(201)
    expect(nova.corpo.credor_nome).toBe('Fornecedor de chocolate')
    const antes = await contas('Aluguel da cozinha')
    expect(antes.length).toBeGreaterThanOrEqual(2)
    expect(antes.every((c) => c.repete_mensal)).toBe(true)

    const parar = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${nova.corpo.id}/parar-repeticao`)
    expect(parar.status, JSON.stringify(parar.corpo)).toBe(200)
    expect(parar.corpo.repete_mensal).toBe(false)
    const depois = await contas('Aluguel da cozinha')
    // As contas ja criadas ficam (estado muda, nada e apagado) e nenhuma nova nasce.
    expect(depois.map((c) => c.id).sort()).toEqual(antes.map((c) => c.id).sort())
    expect(depois.every((c) => !c.repete_mensal)).toBe(true)
  })

  it('patricia: paga a conta do mes e a seguinte continua na lista, uma só, a pagar', async () => {
    const venc = diasAtras(3)
    const nova = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Boleto do chocolate', valor_centavos: 80_000,
      vencimento: venc, repetir: 'mensal',
    })
    expect(nova.status, JSON.stringify(nova.corpo)).toBe(201)
    const antes = await contas('Boleto do chocolate')
    // A conta vencida e a do mes seguinte (vence em menos de 30 dias).
    expect(antes).toHaveLength(2)
    const [atual, seguinte] = [...antes].sort((a, b) => a.vencimento.localeCompare(b.vencimento)) as [ContaLista, ContaLista]
    expect(atual.status).toBe('a_pagar')

    const paga = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${atual.id}/pagar`, { valor_centavos: 80_000 })
    expect(paga.status, JSON.stringify(paga.corpo)).toBe(200)
    expect(paga.corpo.status).toBe('pago')

    const depois = await contas('Boleto do chocolate')
    expect(depois).toHaveLength(2) // pagar nao duplica a seguinte
    expect(depois.find((c) => c.id === atual.id)!.status).toBe('pago')
    expect(depois.find((c) => c.id === seguinte.id)!.status).toBe('a_pagar')
    expect(depois.find((c) => c.id === seguinte.id)!.vencimento > atual.vencimento).toBe(true)
  })

  it('o gerente de uma loja ve e lança o financeiro da loja dele, e não o da loja irmã da mesma conta (kenji)', async () => {
    const minha = await chamar(m, m.gerente, m.A.loja, 'GET', '/contas')
    expect(minha.status).toBe(200)
    const irma = await chamar(m, m.gerente, lojaIrma, 'GET', '/contas')
    expect([403, 404]).toContain(irma.status)
    const acerto = await chamar(m, m.gerente, lojaIrma, 'GET', `/acertos?de=${diasAtras(6)}&ate=${diasAtras(0)}`)
    expect([403, 404]).toContain(acerto.status)
    const lancar = await chamar(m, m.gerente, lojaIrma, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Invasão', valor_centavos: 100,
    })
    expect([403, 404]).toContain(lancar.status)
    // O dono, que e da conta toda, ve a loja irma (vazia).
    expect((await chamar(m, m.dono, lojaIrma, 'GET', '/contas')).status).toBe(200)
  })

  it('atendente não alcança o financeiro', async () => {
    expect((await chamar(m, m.atendente, m.A.loja, 'GET', '/contas')).status).toBe(403)
    expect((await chamar(m, m.atendente, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'x', valor_centavos: 100,
    })).status).toBe(403)
  })

  it('repetição quinzenal: cria a conta a cada 15 dias, pagar gera só a seguinte e parar de repetir congela (patricia)', async () => {
    const venc = diasAtras(3)
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Quinzenal', valor_centavos: 100,
      vencimento: venc, repetir: 'quinzenal',
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(r.corpo).toMatchObject({ repete: 'quinzenal', repete_mensal: false })
    const antes = await contas('Quinzenal')
    expect(antes).toHaveLength(2)
    const [atual, seguinte] = [...antes].sort((a, b) => a.vencimento.localeCompare(b.vencimento)) as [ContaLista, ContaLista]
    const dias = (Date.parse(seguinte.vencimento) - Date.parse(atual.vencimento)) / 86_400_000
    expect(dias).toBe(15)

    const paga = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${atual.id}/pagar`, { valor_centavos: 100 })
    expect(paga.status).toBe(200)
    // Paga e lista de novo: nenhuma conta nova nasce, a seguinte continua a pagar.
    const depois = await contas('Quinzenal')
    expect(depois).toHaveLength(2)
    expect(depois.find((c) => c.id === seguinte.id)!.status).toBe('a_pagar')
    const lista = (await chamar(m, m.dono, m.A.loja, 'GET', '/contas')).corpo.itens as Array<{
      id: string; proxima_vencimento: string | null; proxima_aparece_em: string | null
    }>
    const ultima = lista.find((c) => c.id === seguinte.id)!
    expect(ultima.proxima_vencimento).not.toBeNull()
    expect((Date.parse(ultima.proxima_vencimento!) - Date.parse(ultima.proxima_aparece_em!)) / 86_400_000).toBe(15)

    const parar = await chamar(m, m.dono, m.A.loja, 'POST', `/contas/${seguinte.id}/parar-repeticao`)
    expect(parar.status).toBe(200)
    expect(parar.corpo.repete).toBeNull()
    expect(await contas('Quinzenal')).toHaveLength(2)
  })

  it('repetição desconhecida (semanal) continua recusada pelo contrato', async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/contas', {
      credor_tipo: 'fornecedor', credor_id: fornecedorId, descricao: 'Semanal', valor_centavos: 100,
      vencimento: diasAtras(0), repetir: 'semanal',
    })
    expect(r.status).toBe(400)
    expect(await contas('Semanal')).toHaveLength(0)
  })
})
