// Item por dia da semana (programacao do item) na visao "pedivel agora".
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip

const hojeSp = (): number => {
  const dia = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' }).format(new Date())
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(dia)
}

d('cardapio: item por dia da semana', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    await encerrar(m)
  })

  it('o item so e pedivel no dia da semana configurado (America/Sao_Paulo)', async () => {
    const cat = (await chamar(m, m.dono, m.lojaA, 'POST', '/categorias', { nome: 'Pratos' })).corpo.id
    const hoje = hojeSp()
    const dia = (n: number) => ({ janelas: [{ dias: [n], inicio: '00:00', fim: '24:00' }] })
    const hojeIt = await chamar(m, m.dono, m.lojaA, 'POST', '/itens', { preco_centavos: 1000, categoria_id: cat, nome: 'Feijoada de hoje', programacao: dia(hoje) })
    const outro = await chamar(m, m.dono, m.lojaA, 'POST', '/itens', { preco_centavos: 1000, categoria_id: cat, nome: 'Feijoada de outro dia', programacao: dia((hoje + 3) % 7) })
    const livre = await chamar(m, m.dono, m.lojaA, 'POST', '/itens', { preco_centavos: 1000, categoria_id: cat, nome: 'Arroz' })
    expect(hojeIt.status).toBe(201)
    expect(hojeIt.corpo.programacao.janelas[0].fim).toBe('24:00')
    expect(livre.corpo.programacao).toBeNull()

    const pedivel = await chamar(m, m.dono, m.lojaA, 'GET', '/publico-resolvido')
    const nomes = pedivel.corpo.categorias.flatMap((c: { itens: { nome: string }[] }) => c.itens.map((i) => i.nome)).sort()
    expect(nomes).toEqual(['Arroz', 'Feijoada de hoje'])
    // O painel ainda mostra os tres (com a programacao), para o dono editar.
    const painel = await chamar(m, m.dono, m.lojaA, 'GET', '/')
    expect(painel.corpo.categorias[0].itens).toHaveLength(3)

    // Tirar a programacao devolve o item para todos os dias.
    const limpo = await chamar(m, m.dono, m.lojaA, 'PATCH', `/itens/${outro.corpo.id}`, { programacao: null })
    expect(limpo.corpo.programacao).toBeNull()
    const de_novo = await chamar(m, m.dono, m.lojaA, 'GET', '/publico-resolvido')
    expect(de_novo.corpo.categorias[0].itens).toHaveLength(3)
  })
})
