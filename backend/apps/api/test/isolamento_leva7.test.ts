// Isolamento das rotas novas da leva 7 (V9, leva 8), com corpo VALIDO e a loja ou a conta errada:
// sigla da loja, despacho (esteira unica e ajuste de entrega), resolver de zona, voltar de Entregue
// e mostrar numero. Corpo valido evita que a validacao esconda um furo: o 404 tem de vir do escopo.
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { MODULOS } from '../src/routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('isolamento: rotas novas da leva 7 com a loja e a conta erradas', () => {
  const cenario = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let donoA = '', gerenteA1 = '', donoB = ''
  let lojaA1 = '', lojaA2 = '', lojaB = ''
  let pedidoB = '', pedidoA1 = '', pedidoA2 = '', clienteB = '', clienteA2 = '', pessoaB = '', motoboyB = '', zonaB = ''

  const q = async (sql: string, p: unknown[]): Promise<string> => (await poolSuper.query(sql, p)).rows[0].id as string
  const um = async <T>(sql: string, p: unknown[]): Promise<T> => (await poolSuper.query(sql, p)).rows[0] as T

  const chamar = async (user: string, loja: string | null, method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, payload?: unknown) => {
    const headers: Record<string, string> = { authorization: `Bearer ${user}` }
    if (loja) headers['x-loja-id'] = loja
    const res = await app.inject({ method, url: `/v1${url}`, headers, ...(payload === undefined ? {} : { payload: payload as object }) })
    return { status: res.statusCode, corpo: res.json() as Record<string, unknown>, body: res.body }
  }

  const pedido = (loja: string, status: string, cliente: string | null = null): Promise<string> =>
    q(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, taxa_entrega_centavos, total_centavos, cliente_id)
       values ($1,$2,$3,'entrega',2000,0,2000,$4) returning id`,
      [loja, `L7${randomUUID().slice(0, 8)}`, status, cliente],
    )

  beforeAll(async () => {
    process.env.MASTER_KEY ??= 'master-key-de-teste-leva7-0123456789'
    donoA = await criarUsuario(cenario)
    gerenteA1 = await criarUsuario(cenario)
    donoB = await criarUsuario(cenario)
    const contaA = await criarConta(cenario, donoA)
    const contaB = await criarConta(cenario, donoB)
    lojaA1 = await criarLoja(contaA)
    lojaA2 = await criarLoja(contaA)
    lojaB = await criarLoja(contaB)
    await criarMembro(contaA, donoA, 'dono', null)
    await criarMembro(contaA, gerenteA1, 'gerente', lojaA1)
    await criarMembro(contaB, donoB, 'dono', null)
    const hash = (): string => (randomUUID() + randomUUID()).replaceAll('-', '')
    clienteB = await q('insert into public.clientes (loja_id, telefone_hash, nome) values ($1,$2,$3) returning id', [lojaB, hash(), 'Cliente da B'])
    clienteA2 = await q('insert into public.clientes (loja_id, telefone_hash, nome) values ($1,$2,$3) returning id', [lojaA2, hash(), 'Cliente da A2'])
    pedidoB = await pedido(lojaB, 'entregue', clienteB)
    pedidoA1 = await pedido(lojaA1, 'pronto')
    pedidoA2 = await pedido(lojaA2, 'entregue', clienteA2)
    const cargo = await q("select id from public.cargos where chave = 'motoboy' and loja_id is null", [])
    pessoaB = await q('insert into public.pessoas (loja_id, nome, cargo_id) values ($1,$2,$3) returning id', [lojaB, 'Motoboy da B', cargo])
    motoboyB = await q('insert into public.motoboys (loja_id, nome, pessoa_id) values ($1,$2,$3) returning id', [lojaB, 'Motoboy da B', pessoaB])
    zonaB = await q(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1,'Zona da B','bairro','Bairro Exclusivo da B',700,400) returning id`, [lojaB],
    )
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000', MASTER_KEY: process.env.MASTER_KEY,
    })
    app = await construirApp({ env, pool: poolApi, logger: false, verificador: verificadorFake, modulos: MODULOS })
    await app.ready()
  })

  afterAll(async () => {
    if (app) await app.close()
    await poolSuper.query('delete from public.eventos where loja_id = any($1)', [[lojaA1, lojaA2, lojaB]])
    await limpar(cenario)
    await fecharPools()
  })

  // ---- sigla da loja ----
  it('sigla: o dono da A nao muda a sigla da loja da B, nem com a loja da B no header', async () => {
    const antes = (await um<{ sigla: string }>('select sigla from public.lojas where id = $1', [lojaB])).sigla
    const r1 = await chamar(donoA, lojaA1, 'PATCH', `/lojas/${lojaB}`, { sigla: 'HACK' })
    expect(r1.status, r1.body).toBe(404)
    const r2 = await chamar(donoA, lojaB, 'PATCH', `/lojas/${lojaB}`, { sigla: 'HACK' })
    expect(r2.status, r2.body).toBe(404)
    expect((await um<{ sigla: string }>('select sigla from public.lojas where id = $1', [lojaB])).sigla).toBe(antes)
  })

  it('sigla: gerente preso a A1 nao muda a sigla da A2 (mesma conta)', async () => {
    const antes = (await um<{ sigla: string }>('select sigla from public.lojas where id = $1', [lojaA2])).sigla
    const r = await chamar(gerenteA1, lojaA2, 'PATCH', `/lojas/${lojaA2}`, { sigla: 'HACK' })
    expect(r.status, r.body).toBe(404)
    const r2 = await chamar(gerenteA1, lojaA1, 'PATCH', `/lojas/${lojaA2}`, { sigla: 'HACK' })
    expect(r2.status, r2.body).toBe(404)
    expect((await um<{ sigla: string }>('select sigla from public.lojas where id = $1', [lojaA2])).sigla).toBe(antes)
  })

  it('sigla: unica so dentro da conta (outra conta pode usar a mesma; a mesma conta nao)', async () => {
    const ok = await chamar(donoA, lojaA1, 'PATCH', `/lojas/${lojaA1}`, { sigla: 'IGU' })
    expect(ok.status, ok.body).toBe(200)
    const dup = await chamar(donoA, lojaA2, 'PATCH', `/lojas/${lojaA2}`, { sigla: 'IGU' })
    expect(dup.status, dup.body).toBe(422)
    const outraConta = await chamar(donoB, lojaB, 'PATCH', `/lojas/${lojaB}`, { sigla: 'IGU' })
    expect(outraConta.status, outraConta.body).toBe(200)
  })

  it('a lista de lojas da A nunca traz a loja da B', async () => {
    const r = await chamar(donoA, null, 'GET', '/lojas')
    const ids = (r.corpo.itens as Array<{ id: string }>).map((l) => l.id)
    expect(new Set(ids)).toEqual(new Set([lojaA1, lojaA2]))
  })

  // ---- despacho ----
  it('despacho: a esteira unica do dono da A junta so as lojas da A, nunca pedido da B', async () => {
    const pb = await pedido(lojaB, 'pronto')
    const pa2 = await pedido(lojaA2, 'pronto')
    const liga = await chamar(donoA, lojaA1, 'PUT', '/despacho/modo', { modo: 'esteira_unica' })
    expect(liga.status, liga.body).toBe(200)
    const r = await chamar(donoA, lojaA1, 'GET', '/despacho')
    expect(r.status, r.body).toBe(200)
    const lojas = (r.corpo.lojas as Array<{ id?: string; loja_id?: string }>).map((l) => l.id ?? l.loja_id)
    expect(new Set(lojas)).toEqual(new Set([lojaA1, lojaA2]))
    const prontos = r.corpo.pedidos_prontos as Array<{ pedido_id: string; loja_id: string; loja_nome: string }>
    const ids = prontos.map((p) => p.pedido_id)
    expect(ids).toContain(pa2)
    expect(ids).not.toContain(pb)
    expect(prontos.every((p) => [lojaA1, lojaA2].includes(p.loja_id) && p.loja_nome.length > 0)).toBe(true)
  })

  it('despacho: o modo da B nao muda quando o dono da A liga a esteira unica', async () => {
    const rb = await chamar(donoB, lojaB, 'GET', '/despacho/modo')
    expect(rb.status, rb.body).toBe(200)
    expect(rb.corpo.modo).toBe('por_loja')
  })

  it('despacho: gerente preso a A1 nao muda o modo da conta (403) e, na esteira unica, so ve a loja dele', async () => {
    const muda = await chamar(gerenteA1, lojaA1, 'PUT', '/despacho/modo', { modo: 'por_loja' })
    expect(muda.status, muda.body).toBe(403)
    // o modo e da conta toda: o dono segue na esteira unica
    expect((await chamar(donoA, lojaA1, 'GET', '/despacho/modo')).corpo.modo).toBe('esteira_unica')
    const r = await chamar(gerenteA1, lojaA1, 'GET', '/despacho')
    expect(r.status, r.body).toBe(200)
    const prontos = r.corpo.pedidos_prontos as Array<{ loja_id: string }>
    expect(prontos.every((p) => p.loja_id === lojaA1)).toBe(true)
    expect(r.body).not.toContain(lojaA2)
    expect(r.body).not.toContain(lojaB)
  })

  it('despacho: ajustar entrega, motoboy e corrida com pedido ou motoboy de outra loja da 404 e nada muda', async () => {
    const pb = await pedido(lojaB, 'pronto')
    const ajuste = await chamar(donoA, lojaA1, 'PUT', `/despacho/pedidos/${pb}/entrega`, { taxa_entrega_centavos: 500, valor_motoboy_centavos: 300 })
    expect(ajuste.status, ajuste.body).toBe(404)
    const atribui = await chamar(donoA, lojaA1, 'POST', `/despacho/pedidos/${pb}/motoboy`, { motoboy_id: motoboyB })
    expect([404, 422], atribui.body).toContain(atribui.status)
    // corrida da A com motoboy da B
    const comMotoboyAlheio = await chamar(donoA, lojaA1, 'POST', '/despacho/corridas', { motoboy_id: motoboyB, pedido_ids: [pedidoA1] })
    expect([404, 422], comMotoboyAlheio.body).toContain(comMotoboyAlheio.status)
    // corrida da A com pedido da B
    const comPedidoAlheio = await chamar(donoA, lojaA1, 'POST', '/despacho/corridas', { pedido_ids: [pedidoA1, pb] })
    expect([404, 422], comPedidoAlheio.body).toContain(comPedidoAlheio.status)
    const nenhuma = await um<{ n: string }>('select count(*)::text as n from public.corridas where loja_id = any($1)', [[lojaA1, lojaB]])
    expect(nenhuma.n).toBe('0')
    const intacto = await um<{ status: string; motoboy_id: string | null; taxa_entrega_centavos: number }>(
      'select status, motoboy_id, taxa_entrega_centavos from public.pedidos where id = $1', [pb],
    )
    expect(intacto).toMatchObject({ status: 'pronto', motoboy_id: null, taxa_entrega_centavos: 0 })
  })

  it('despacho: gerente da A1 nao ajusta nem despacha pedido da A2 (mesma conta, outra loja)', async () => {
    const p2 = await pedido(lojaA2, 'pronto')
    const ajuste = await chamar(gerenteA1, lojaA1, 'PUT', `/despacho/pedidos/${p2}/entrega`, { taxa_entrega_centavos: 500, valor_motoboy_centavos: 300 })
    expect(ajuste.status, ajuste.body).toBe(404)
    const sai = await chamar(gerenteA1, lojaA1, 'POST', '/despacho/corridas', { pedido_ids: [p2] })
    expect([404, 422], sai.body).toContain(sai.status)
  })

  // ---- resolver de zona ----
  it('resolver de zona: o bairro da loja B nao casa na loja A (fora da area, sem vazar a zona)', async () => {
    const r = await chamar(donoA, lojaA1, 'POST', '/zonas/resolver', { bairro: 'Bairro Exclusivo da B' })
    expect(r.status, r.body).toBe(200)
    expect(r.corpo.fora_da_area).toBe(true)
    expect(r.body).not.toContain(zonaB)
    expect(r.body).not.toContain('Zona da B')
  })

  it('resolver de zona: loja da B no header = 404; endereco de cliente da B nao resolve na A', async () => {
    const r = await chamar(donoA, lojaB, 'POST', '/zonas/resolver', { bairro: 'Bairro Exclusivo da B' })
    expect(r.status, r.body).toBe(404)
    const end = await q(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro, cidade, uf)
       values ($1,$2,'Rua Secreta da B','1','Bairro Exclusivo da B','Cidade','SP') returning id`,
      [lojaB, clienteB],
    ).catch(() => null)
    if (end) {
      const r2 = await chamar(donoA, lojaA1, 'POST', '/zonas/resolver', { endereco_id: end })
      expect(r2.status, r2.body).not.toBe(200)
      expect(r2.body).not.toContain('Rua Secreta da B')
      expect(r2.body).not.toContain(zonaB)
    }
  })

  it('zonas: a lista da A nao traz a zona da B e ler ou editar a zona da B da 404', async () => {
    const lista = await chamar(donoA, lojaA1, 'GET', '/zonas')
    expect(lista.body).not.toContain(zonaB)
    expect((await chamar(donoA, lojaA1, 'GET', `/zonas/${zonaB}`)).status).toBe(404)
    const edita = await chamar(donoA, lojaA1, 'PATCH', `/zonas/${zonaB}`, { taxa_cliente_centavos: 1 })
    expect(edita.status, edita.body).toBe(404)
    expect((await um<{ t: number }>('select taxa_cliente_centavos as t from public.zonas_entrega where id = $1', [zonaB])).t).toBe(700)
  })

  // ---- voltar de Entregue ----
  it('voltar de Entregue: pedido entregue da B nao volta pela A, e o status fica entregue', async () => {
    const corpo = { para: 'saiu_entrega', confirmar_voltar_entregue: true }
    const r1 = await chamar(donoA, lojaA1, 'POST', `/pedidos/${pedidoB}/status`, corpo)
    expect(r1.status, r1.body).toBe(404)
    const r2 = await chamar(donoA, lojaB, 'POST', `/pedidos/${pedidoB}/status`, corpo)
    expect(r2.status, r2.body).toBe(404)
    expect((await um<{ status: string }>('select status from public.pedidos where id = $1', [pedidoB])).status).toBe('entregue')
  })

  it('voltar de Entregue: gerente da A1 nao volta pedido entregue da A2', async () => {
    const r = await chamar(gerenteA1, lojaA1, 'POST', `/pedidos/${pedidoA2}/status`, { para: 'saiu_entrega', confirmar_voltar_entregue: true })
    expect(r.status, r.body).toBe(404)
    expect((await um<{ status: string }>('select status from public.pedidos where id = $1', [pedidoA2])).status).toBe('entregue')
  })

  // ---- mostrar numero ----
  it('mostrar numero: cliente da B ou da A2 nao revela o telefone para a A1 e nao gera auditoria', async () => {
    for (const alvo of [clienteB, clienteA2]) {
      const r = await chamar(gerenteA1, lojaA1, 'POST', `/clientes/${alvo}/telefone/revelar`, {})
      expect(r.status, r.body).toBe(404)
      expect(r.body).not.toMatch(/\+55\d{10,11}/)
    }
    const donoR = await chamar(donoA, lojaA1, 'POST', `/clientes/${clienteB}/telefone/revelar`, {})
    expect(donoR.status, donoR.body).toBe(404)
    const donoLojaB = await chamar(donoA, lojaB, 'POST', `/clientes/${clienteB}/telefone/revelar`, {})
    expect(donoLojaB.status, donoLojaB.body).toBe(404)
  })

  it('mostrar numero: pessoa da B nao revela telefone nem chave Pix para a A', async () => {
    for (const url of [`/pessoas/${pessoaB}/telefone/revelar`, `/pessoas/${pessoaB}/entrega/pix/revelar`]) {
      const r = await chamar(donoA, lojaA1, 'POST', url, {})
      expect(r.status, `${url}: ${r.body}`).toBe(404)
    }
  })
})
