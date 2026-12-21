// Fiado da Cida, do pedido até a baixa: o pedido fiado entra em "Quem deve" com o nome do cliente,
// fica fora do recebido do dia, a baixa em Pix não mexe na gaveta de dinheiro, e pedido que deu
// problema não conta como dívida.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarCaixaRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('caixa: fiado da Cida, do pedido até a baixa', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', loja = '', lourdes = '', caixaId = ''

  const chamar = (metodo: 'GET' | 'POST', url: string, payload?: unknown) =>
    app.inject({
      method: metodo, url: `/v1/caixa${url}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })

  async function fiado(total: number, status = 'entregue'): Promise<string> {
    return (await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, cliente_id, codigo, status, modalidade, subtotal_centavos, total_centavos,
                                   fiado_em, entregue_em, problema_motivo)
       values ($1,$2,$3,$4::status_pedido,'entrega',$5,$5, now(),
               case when $4 = 'entregue' then now() end, case when $4 = 'problema' then 'cliente não estava' end)
       returning id`,
      [loja, lourdes, `F${randomUUID().slice(0, 8)}`, status, total],
    )).rows[0]!.id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    lourdes = randomUUID()
    await poolSuper.query(
      'insert into public.clientes (id, loja_id, telefone_hash, nome) values ($1,$2,$3,$4)',
      [lourdes, loja, randomUUID().replace(/-/g, '').padEnd(64, '0'), 'Dona Lourdes'],
    )
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'caixa', plugin: criarCaixaRoutes() }],
    })
    await app.ready()
    const ab = await chamar('POST', '/abrir', { saldo_inicial_centavos: 5000 })
    expect(ab.statusCode, ab.body).toBe(201)
    caixaId = ab.json().id
  })

  afterAll(async () => {
    await app?.close()
    await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.caixas where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.pedidos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('quem deve mostra o nome do cliente e o valor; o fiado não entra no recebido do dia', async () => {
    const p = await fiado(3200)
    const lista = (await chamar('GET', '/fiado')).json()
    expect(lista.itens).toHaveLength(1)
    expect(lista.itens[0]).toMatchObject({ pedido_id: p, cliente_nome: 'Dona Lourdes', total_centavos: 3200 })
    const rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.total_recebido_centavos).toBe(0)
    expect(rel.fiado_em_aberto_centavos).toBe(3200)
  })

  it('baixa em Pix entra no recebido por forma e não aumenta o dinheiro esperado na gaveta', async () => {
    const [p] = (await chamar('GET', '/fiado')).json().itens as Array<{ pedido_id: string }>
    const b = await chamar('POST', `/fiado/${p!.pedido_id}/baixa`, { forma_pagamento: 'pix' })
    expect(b.statusCode, b.body).toBe(200)
    const rel = (await chamar('GET', `/${caixaId}/relatorio`)).json()
    expect(rel.fiado_recebido_por_forma.pix).toBe(3200)
    expect(rel.saldo_esperado_dinheiro_centavos).toBe(5000)
    expect(rel.fiado_em_aberto_centavos).toBe(0)
    expect((await chamar('GET', '/fiado')).json().itens).toHaveLength(0)
  })

  it('pedido fiado que deu problema sai de "Quem deve", não aceita baixa e volta se for reaberto', async () => {
    const p = await fiado(1800, 'problema')
    const lista = (await chamar('GET', '/fiado')).json()
    expect(lista.itens).toHaveLength(0)
    expect(lista.total_centavos).toBe(0)
    const b = await chamar('POST', `/fiado/${p}/baixa`, { forma_pagamento: 'dinheiro' })
    expect(b.statusCode).toBe(409)
    expect(b.json().error.code).toBe('fiado_sem_divida')
    await poolSuper.query("update public.pedidos set status = 'entregue', entregue_em = now() where id = $1", [p])
    expect((await chamar('GET', '/fiado')).json().itens).toHaveLength(1)
  })

  it('pedido cancelado não é dívida, e o filtro por cliente devolve só as dívidas dele', async () => {
    const cancelado = await fiado(900, 'cancelado')
    const aberto = await fiado(2500)
    const outro = randomUUID()
    await poolSuper.query(
      'insert into public.clientes (id, loja_id, telefone_hash, nome) values ($1,$2,$3,$4)',
      [outro, loja, randomUUID().replace(/-/g, '').padEnd(64, '0'), 'Seu Zé'],
    )
    await poolSuper.query('update public.pedidos set cliente_id = $2 where id = $1', [aberto, outro])
    const todos = (await chamar('GET', '/fiado')).json()
    expect(todos.itens.map((i: { pedido_id: string }) => i.pedido_id)).not.toContain(cancelado)
    const doZe = (await chamar('GET', `/fiado?cliente_id=${outro}`)).json()
    expect(doZe.itens).toHaveLength(1)
    expect(doZe.itens[0].pedido_id).toBe(aberto)
    expect(doZe.total_centavos).toBe(2500)
    const daLourdes = (await chamar('GET', `/fiado?cliente_id=${lourdes}`)).json()
    expect(daLourdes.itens.map((i: { pedido_id: string }) => i.pedido_id)).not.toContain(aberto)
    const b = await chamar('POST', `/fiado/${cancelado}/baixa`, { forma_pagamento: 'dinheiro' })
    expect(b.json().error.code).toBe('fiado_sem_divida')
  })
})
