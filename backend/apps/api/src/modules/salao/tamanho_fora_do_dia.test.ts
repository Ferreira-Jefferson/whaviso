// Rodada 4 (kenji P3 e patricia-r4-002): a api é quem recusa; a tela só avisa antes.
// Item de categoria fora do dia e grupo "Tamanho" com máximo vazio (dado antigo) na comanda.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[salao/tamanho_fora_do_dia] banco inacessivel: integracao PULADA.')

async function uma<T = { id: string }>(sql: string, params: unknown[]): Promise<T> {
  const r = await poolSuper.query(sql, params)
  return r.rows[0] as T
}

function diaDeHoje(): number {
  const nome = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' }).format(new Date())
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(nome)
}

d('salao: item fora do dia pela categoria e grupo de tamanho (rodada 4)', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    if (m) await encerrar(m)
  })

  const comoDono = (metodo: 'GET' | 'POST' | 'PATCH', url: string, corpo?: unknown) =>
    chamar(m, m.dono, m.A.loja, metodo, url, corpo)
  const abrirComandaEm = async (nomeMesa: string): Promise<string> => {
    const mesa = (await comoDono('POST', '/mesas', { nome: nomeMesa })).corpo
    return (await comoDono('POST', '/comandas', { mesa_id: mesa.id })).corpo.id as string
  }

  it('categoria fora do dia recusa o item, mesmo com opção escolhida', async () => {
    const prog = JSON.stringify({ janelas: [{ dias: [(diaDeHoje() + 3) % 7], inicio: '00:00', fim: '24:00' }] })
    const cat = (await uma(
      'insert into public.categorias (loja_id, nome, programacao) values ($1,$2,$3::jsonb) returning id',
      [m.A.loja, 'Só de outro dia', prog])).id
    const item = (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,'Feijoada',4900) returning id`,
      [m.A.loja, cat])).id
    const grupo = (await uma(
      `insert into public.grupos_opcoes (loja_id, nome, tipo, obrigatorio, min_escolhas, max_escolhas, ordem)
       values ($1,'Porção','customizado',true,1,1,0) returning id`, [m.A.loja])).id
    const op = (await uma(
      'insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1,$2,$3,0) returning id',
      [m.A.loja, grupo, 'Média'])).id
    await poolSuper.query('insert into public.item_grupos (item_id, grupo_id, loja_id, incluir) values ($1,$2,$3,true)', [item, grupo, m.A.loja])
    const comanda = await abrirComandaEm('Mesa categoria fora do dia')
    const r = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: item, quantidade: 1, opcoes_ids: [op] })
    expect(r.status).toBe(422)
    expect(r.corpo.error.code).toBe('item_indisponivel')
    const detalhe = await comoDono('GET', `/comandas/${comanda}`)
    expect(detalhe.corpo.itens).toHaveLength(0)
  })

  it('grupo Tamanho com máximo vazio no banco vale 1: dois tamanhos são recusados', async () => {
    const cat = (await uma('insert into public.categorias (loja_id, nome) values ($1,$2) returning id', [m.A.loja, 'Bolos'])).id
    const item = (await uma(
      `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,'Bolo',10000) returning id`,
      [m.A.loja, cat])).id
    const grupo = (await uma(
      `insert into public.grupos_opcoes (loja_id, nome, tipo, obrigatorio, min_escolhas, max_escolhas, ordem)
       values ($1,'Tamanho','tamanho',true,1,null,0) returning id`, [m.A.loja])).id
    const kg1 = (await uma('insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1,$2,$3,0) returning id', [m.A.loja, grupo, '1 kg'])).id
    const kg2 = (await uma('insert into public.opcoes (loja_id, grupo_id, nome, preco_centavos) values ($1,$2,$3,10000) returning id', [m.A.loja, grupo, '2 kg'])).id
    await poolSuper.query('insert into public.item_grupos (item_id, grupo_id, loja_id, incluir) values ($1,$2,$3,true)', [item, grupo, m.A.loja])
    const comanda = await abrirComandaEm('Mesa bolo')
    const dois = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: item, quantidade: 1, opcoes_ids: [kg1, kg2] })
    expect(dois.status).toBe(422)
    expect(dois.corpo.error.code).toBe('grupo_excede_maximo')
    const um = await comoDono('POST', `/comandas/${comanda}/itens`, { item_id: item, quantidade: 1, opcoes_ids: [kg2] })
    expect(um.status, JSON.stringify(um.corpo)).toBe(200)
  })
})
