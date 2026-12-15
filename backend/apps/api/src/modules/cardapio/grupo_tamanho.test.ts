// Grupo do tipo "Tamanho" é escolha única: o máximo é sempre 1 (patricia-r4-002).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip
if (!online) console.warn('[cardapio/grupo_tamanho] banco inacessivel: integracao PULADA.')

d('cardapio: grupo Tamanho vale máximo 1', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    await encerrar(m)
  })

  it('criar sem máximo grava máximo 1; máximo maior que 1 também vira 1', async () => {
    const vazio = await chamar(m, m.dono, m.lojaA, 'POST', '/grupos', {
      nome: 'Tamanho do bolo',
      tipo: 'tamanho',
      obrigatorio: true,
      opcoes: [{ nome: '1 kg' }, { nome: '2 kg' }],
    })
    expect(vazio.status, JSON.stringify(vazio.corpo)).toBe(201)
    expect(vazio.corpo.max_escolhas).toBe(1)
    expect(vazio.corpo.min_escolhas).toBe(1)
    const alto = await chamar(m, m.dono, m.lojaA, 'POST', '/grupos', {
      nome: 'Tamanho da pizza',
      tipo: 'tamanho',
      max_escolhas: 3,
      opcoes: [{ nome: 'M' }, { nome: 'G' }],
    })
    expect(alto.corpo.max_escolhas).toBe(1)
  })

  it('mudar um grupo livre para o tipo Tamanho passa o máximo para 1', async () => {
    const g = await chamar(m, m.dono, m.lojaA, 'POST', '/grupos', {
      nome: 'Porção',
      tipo: 'customizado',
      opcoes: [{ nome: 'a' }, { nome: 'b' }],
    })
    expect(g.corpo.max_escolhas).toBeNull()
    const r = await chamar(m, m.dono, m.lojaA, 'PATCH', `/grupos/${g.corpo.id}`, { tipo: 'tamanho' })
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.max_escolhas).toBe(1)
  })
})
