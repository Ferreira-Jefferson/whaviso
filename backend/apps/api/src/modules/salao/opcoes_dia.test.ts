// Salão: "Lançar item" aplica as mesmas regras do pedido de delivery. Grupo de opções
// obrigatório (ex.: Arroz do Temaki), máximo por grupo, preço das opções somado e item que só
// vende em certos dias da semana (programação do item, migration 0100).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[salao/opcoes] banco inacessivel: integracao PULADA.')

async function uma<T = { id: string }>(sql: string, params: unknown[]): Promise<T> {
  const r = await poolSuper.query(sql, params)
  return r.rows[0] as T
}

const SEMANA = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
function diaDeHoje(): number {
  const nome = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' }).format(new Date())
  return SEMANA.indexOf(nome)
}

d('salao: opções obrigatórias e dia da semana no lançar item', () => {
  let m: Mundo
  let categoria = ''
  let temaki = ''
  let comArroz = ''
  let semArroz = ''

  beforeAll(async () => {
    m = await montarMundo()
    categoria = (await uma('insert into public.categorias (loja_id, nome) values ($1,$2) returning id', [m.A.loja, 'SalaoOpcoes'])).id
    temaki = (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,'Temaki',3200) returning id`,
      [m.A.loja, categoria])).id
    const grupo = (await uma(
      `insert into public.grupos_opcoes (loja_id, nome, tipo, obrigatorio, min_escolhas, max_escolhas, ordem)
       values ($1,'Arroz','customizado',true,1,1,0) returning id`, [m.A.loja])).id
    comArroz = (await uma(
      'insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1,$2,$3,$4) returning id',
      [m.A.loja, grupo, 'Com arroz', 400])).id
    semArroz = (await uma(
      'insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1,$2,$3,$4) returning id',
      [m.A.loja, grupo, 'Sem arroz', 0])).id
    await poolSuper.query('insert into public.item_grupos (item_id, grupo_id, loja_id, incluir) values ($1,$2,$3,true)', [temaki, grupo, m.A.loja])
  })
  afterAll(async () => { if (m) await encerrar(m) })

  const comoDono = (metodo: 'GET' | 'POST' | 'PATCH', url: string, corpo?: unknown) =>
    chamar(m, m.dono, m.A.loja, metodo, url, corpo)
  const abrirComandaEm = async (nomeMesa: string): Promise<string> => {
    const mesa = (await comoDono('POST', '/mesas', { nome: nomeMesa })).corpo
    const c = await comoDono('POST', '/comandas', { mesa_id: mesa.id })
    expect(c.status, JSON.stringify(c.corpo)).toBe(201)
    return c.corpo.id as string
  }

  it('recusa o item sem a opção do grupo obrigatório, dizendo qual grupo', async () => {
    const comanda = await abrirComandaEm('Mesa obrigatório')
    const r = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: temaki, quantidade: 1 })
    expect(r.status).toBe(422)
    expect(r.corpo.error.code).toBe('grupo_obrigatorio')
    expect(r.corpo.error.message).toContain('Arroz')
  })

  it('lança com a opção: soma o preço, guarda o snapshot e mostra na comanda', async () => {
    const comanda = await abrirComandaEm('Mesa com arroz')
    const r = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: temaki, quantidade: 2, opcoes_ids: [comArroz] })
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.total_centavos).toBe(2 * 3600)
    const linha = r.corpo.itens[0]
    expect(linha.preco_unitario_centavos).toBe(3600)
    expect(linha.opcoes).toEqual([{ opcao_id: comArroz, grupo: 'Arroz', nome: 'Com arroz', preco_centavos: 400 }])
  })

  it('recusa duas opções num grupo de escolha única e opção de outro item', async () => {
    const comanda = await abrirComandaEm('Mesa máximo')
    const duas = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: temaki, quantidade: 1, opcoes_ids: [comArroz, semArroz] })
    expect(duas.status).toBe(422)
    expect(duas.corpo.error.code).toBe('grupo_excede_maximo')
    const outro = (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,'Suco',900) returning id`,
      [m.A.loja, categoria])).id
    const invalida = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: outro, quantidade: 1, opcoes_ids: [comArroz] })
    expect(invalida.status).toBe(422)
    expect(invalida.corpo.error.code).toBe('opcao_invalida')
  })

  it('item sem grupo continua lançando só com item e quantidade', async () => {
    const simples = (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,'Água',500) returning id`,
      [m.A.loja, categoria])).id
    const comanda = await abrirComandaEm('Mesa simples')
    const r = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: simples, quantidade: 1 })
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.itens[0].opcoes).toEqual([])
  })

  it('item de outro dia da semana é recusado; no dia certo, lança', async () => {
    const dia = diaDeHoje()
    const prog = (dias: number[]) => JSON.stringify({ janelas: [{ dias, inicio: '00:00', fim: '23:59' }] })
    const feijoada = (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos, programacao) values ($1,$2,'Feijoada',4900,$3::jsonb) returning id`,
      [m.A.loja, categoria, prog([(dia + 3) % 7])])).id
    const comanda = await abrirComandaEm('Mesa feijoada')
    const fora = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: feijoada, quantidade: 1 })
    expect(fora.status).toBe(422)
    expect(fora.corpo.error.code).toBe('item_indisponivel')
    expect(fora.corpo.error.message).toContain('Feijoada')
    await poolSuper.query('update public.itens set programacao = $2::jsonb where id = $1', [feijoada, prog([dia])])
    const dentro = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: feijoada, quantidade: 1 })
    expect(dentro.status, JSON.stringify(dentro.corpo)).toBe(200)
  })
})
