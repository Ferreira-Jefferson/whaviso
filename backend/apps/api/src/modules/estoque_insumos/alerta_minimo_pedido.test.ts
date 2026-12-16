// Alerta de estoque mínimo disparado por pedido real (Patricia, estoque): o pedido baixa o insumo
// pela ficha técnica e, ao chegar no mínimo, o insumo passa a aparecer em /baixo-estoque com
// abaixo_minimo = true. A baixa vem do trigger do banco (migration 0055), sem passar pela api de estoque.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarEstoqueRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('estoque: alerta de mínimo ao vender', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', loja = '', cliente = '', bolo = '', farinha = ''

  const chamar = (url: string) =>
    app.inject({
      method: 'GET', url: `/v1/estoque-insumos${url}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
    })

  async function vender(qtd: number): Promise<string> {
    const pedido = (await poolSuper.query(
      `insert into public.pedidos (loja_id, cliente_id, codigo, status, origem, modalidade, subtotal_centavos, taxa_entrega_centavos, total_centavos)
       values ($1,$2,$3,'rascunho','whatsapp','retirada',$4,0,$4) returning id`,
      [loja, cliente, `AL${randomUUID().slice(0, 8)}`, qtd * 9000],
    )).rows[0].id as string
    await poolSuper.query(
      `insert into public.itens_pedido (pedido_id, loja_id, item_id, nome_snapshot, preco_unitario_centavos, quantidade, total_centavos)
       values ($1,$2,$3,'Bolo',9000,$4,$5)`, [pedido, loja, bolo, qtd, qtd * 9000],
    )
    await poolSuper.query("update public.pedidos set status = 'novo' where id = $1", [pedido])
    return pedido
  }

  const saldo = async () =>
    Number((await poolSuper.query('select quantidade_atual::text as q from public.insumos where id = $1', [farinha])).rows[0].q)

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    cliente = randomUUID()
    await poolSuper.query(
      'insert into public.clientes (id, loja_id, telefone_hash, nome) values ($1,$2,$3,$4)',
      [cliente, loja, randomUUID().replace(/-/g, '').padEnd(64, '0'), 'Cliente'],
    )
    const cat = (await poolSuper.query(
      'insert into public.categorias (loja_id, nome) values ($1,$2) returning id', [loja, 'Bolos'],
    )).rows[0].id
    bolo = (await poolSuper.query(
      'insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,$3,9000) returning id',
      [loja, cat, 'Bolo'],
    )).rows[0].id
    farinha = (await poolSuper.query(
      `insert into public.insumos (loja_id, nome, unidade, quantidade_atual, quantidade_minima)
       values ($1,'Farinha','kg',10,2) returning id`, [loja],
    )).rows[0].id
    await poolSuper.query(
      'insert into public.fichas_tecnicas (loja_id, item_id, insumo_id, quantidade, ativo) values ($1,$2,$3,2,true)',
      [loja, bolo, farinha],
    )
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'estoque-insumos', plugin: criarEstoqueRoutes() }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    await poolSuper.query('delete from public.movimentos_insumo where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.movimentos_item_estoque where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('acima do mínimo: nenhum alerta', async () => {
    await vender(1) // 10 - 2 = 8
    expect(await saldo()).toBe(8)
    const r = await chamar('/baixo-estoque')
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json().itens).toEqual([])
  })

  it('o pedido que leva o saldo ao mínimo dispara o alerta, na lista e em /baixo-estoque', async () => {
    await vender(3) // 8 - 6 = 2 = mínimo
    expect(await saldo()).toBe(2)
    const baixo = (await chamar('/baixo-estoque')).json().itens as Array<{ nome: string; abaixo_minimo: boolean }>
    expect(baixo.map((i) => i.nome)).toEqual(['Farinha'])
    const lista = (await chamar('')).json().itens as Array<{ nome: string; abaixo_minimo: boolean; quantidade_atual: number }>
    expect(lista.find((i) => i.nome === 'Farinha')).toMatchObject({ abaixo_minimo: true, quantidade_atual: 2 })
  })

  it('insumo que não cobre o pedido nunca fica negativo e o alerta continua', async () => {
    await vender(5) // pediria 10 kg, só há 2
    expect(await saldo()).toBeGreaterThanOrEqual(0)
    const baixo = (await chamar('/baixo-estoque')).json().itens as Array<{ nome: string }>
    expect(baixo.map((i) => i.nome)).toEqual(['Farinha'])
  })
})
