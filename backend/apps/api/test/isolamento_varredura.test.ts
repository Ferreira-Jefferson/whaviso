// Varredura de isolamento entre lojas e contas (V9, leva 8): monta o app REAL (todos os modulos
// do registry) e bate em TODA rota de conteudo de loja com a loja errada e com ids alheios.
// Prova que nenhuma rota entrega dado da loja B ao dono da conta A (nem a outra loja da mesma
// conta quando o usuario esta preso a uma loja), mesmo as rotas novas da leva 7.
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyPluginAsync } from 'fastify'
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

const SENTINELA = 'SENTINELA-LOJA-ALHEIA'
const METODOS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
type Metodo = (typeof METODOS)[number]

// Rotas da CONTA do proprio usuario (nao leem x-loja-id): devolvem so a conta dele, nunca a de outro.
const DA_CONTA = ['/v1/conta', '/v1/acessos-login/eu']

interface RotaVista { metodo: Metodo; url: string; acesso: string | undefined }

d('isolamento: varredura de todas as rotas com loja errada e id alheio', () => {
  const cenario = novoCenario()
  const rotas: RotaVista[] = []
  let app: Awaited<ReturnType<typeof construirApp>>
  let donoA = '', gerenteA1 = '', donoB = ''
  let lojaA1 = '', lojaA2 = '', lojaB = ''
  const alheio: Record<string, string> = {}

  const q = async (sql: string, p: unknown[]): Promise<string> =>
    (await poolSuper.query(sql, p)).rows[0].id as string

  beforeAll(async () => {
    process.env.MASTER_KEY ??= 'master-key-de-teste-varredura-0123456789'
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

    // Dados reais da loja B (e da A2, para o gerente preso a A1), todos com a sentinela no nome.
    const semear = async (loja: string, chave: string): Promise<void> => {
      const cliente = await q(
        'insert into public.clientes (loja_id, telefone_hash, nome) values ($1,$2,$3) returning id',
        [loja, (randomUUID() + randomUUID()).replaceAll('-', ''), `${SENTINELA} cliente`],
      )
      const numero = await q(
        "insert into public.numeros_whatsapp (loja_id, phone_number_id, waba_id) values ($1,$2,'w') returning id",
        [loja, randomUUID()],
      )
      alheio[`clientes${chave}`] = cliente
      alheio[`conversas${chave}`] = await q(
        'insert into public.conversas (loja_id, numero_whatsapp_id, cliente_id) values ($1,$2,$3) returning id',
        [loja, numero, cliente],
      )
      alheio[`pedidos${chave}`] = await q(
        `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, taxa_entrega_centavos, total_centavos, cliente_id)
         values ($1,$2,'pronto','entrega',2000,0,2000,$3) returning id`,
        [loja, `${SENTINELA}-${chave}`, cliente],
      )
      const cargo = await q("select id from public.cargos where chave = 'motoboy' and loja_id is null", [])
      alheio[`pessoas${chave}`] = await q(
        'insert into public.pessoas (loja_id, nome, cargo_id) values ($1,$2,$3) returning id',
        [loja, `${SENTINELA} pessoa`, cargo],
      )
      alheio[`zonas${chave}`] = await q(
        `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
         values ($1,$2,'bairro','Bairro Alheio',500,300) returning id`,
        [loja, `${SENTINELA} zona`],
      )
      alheio[`caixa${chave}`] = await q(
        'insert into public.caixas (loja_id, aberto_por_user_id, saldo_inicial_centavos) values ($1,$2,0) returning id',
        [loja, donoB],
      )
    }
    await semear(lojaB, 'B')
    await semear(lojaA2, 'A2')

    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
      MASTER_KEY: process.env.MASTER_KEY,
    })
    // Cada modulo registra um hook onRoute no proprio contexto: lista todas as rotas reais.
    const modulos = MODULOS.map((m) => ({
      prefixo: m.prefixo,
      plugin: (async (inst, opts) => {
        inst.addHook('onRoute', (r) => {
          const metodos = (Array.isArray(r.method) ? r.method : [r.method]) as string[]
          for (const metodo of metodos) {
            if (!(METODOS as readonly string[]).includes(metodo)) continue
            const acesso = (r.config as { acesso?: string } | undefined)?.acesso
            rotas.push({ metodo: metodo as Metodo, url: r.url, acesso })
          }
        })
        await m.plugin(inst, opts)
      }) as FastifyPluginAsync,
    }))
    app = await construirApp({ env, pool: poolApi, logger: false, verificador: verificadorFake, modulos })
    await app.ready()
  })

  afterAll(async () => {
    if (app) await app.close()
    await poolSuper.query('delete from public.eventos where loja_id = any($1)', [[lojaA1, lojaA2, lojaB]])
    await limpar(cenario)
    await fecharPools()
  })

  const bater = async (user: string, loja: string | null, metodo: Metodo, url: string) => {
    const headers: Record<string, string> = { authorization: `Bearer ${user}` }
    if (loja) headers['x-loja-id'] = loja
    if (metodo !== 'GET') headers['content-type'] = 'application/json'
    const res = await app.inject({
      method: metodo, url, headers, ...(metodo === 'GET' ? {} : { payload: '{}' }),
    })
    return { status: res.statusCode, body: res.body }
  }

  // Troca cada :param por um id alheio quando o modulo e conhecido, senao por um uuid solto.
  const preencher = (url: string, chave: string): string => {
    const modulo = url.split('/')[2] ?? ''
    const mapa: Record<string, string> = {
      clientes: 'clientes', conversas: 'conversas', pedidos: 'pedidos', pessoas: 'pessoas', zonas: 'zonas', caixa: 'caixa',
    }
    const id = alheio[`${mapa[modulo] ?? ''}${chave}`] ?? randomUUID()
    return url.replace(/:(\w+)/g, (_m, nome: string) => (nome === 'pedidoId' ? alheio[`pedidos${chave}`] ?? randomUUID() : nome.toLowerCase().includes('id') && nome !== 'id' ? randomUUID() : id))
  }

  const escopoLoja = (): RotaVista[] =>
    rotas.filter((r) => r.acesso === 'conteudo_de_loja' && !DA_CONTA.some((p) => r.url.startsWith(p)))

  it('o app tem rotas de loja suficientes para a varredura valer', () => {
    expect(escopoLoja().length).toBeGreaterThan(150)
  })

  it('x-loja-id de OUTRA CONTA: nenhuma rota de loja responde 2xx nem entrega a sentinela', async () => {
    const falhas: string[] = []
    for (const r of escopoLoja()) {
      const res = await bater(donoA, lojaB, r.metodo, preencher(r.url, 'B'))
      if (res.status < 400 || res.status >= 500 || res.body.includes(SENTINELA)) {
        falhas.push(`${r.metodo} ${r.url} -> ${res.status}`)
      }
    }
    expect(falhas).toEqual([])
  }, 300_000)

  it('gerente preso a A1 com x-loja-id da A2 (mesma conta): nenhuma rota de loja abre', async () => {
    const falhas: string[] = []
    for (const r of escopoLoja()) {
      const res = await bater(gerenteA1, lojaA2, r.metodo, preencher(r.url, 'A2'))
      if (res.status < 400 || res.status >= 500 || res.body.includes(SENTINELA)) {
        falhas.push(`${r.metodo} ${r.url} -> ${res.status}`)
      }
    }
    expect(falhas).toEqual([])
  }, 300_000)

  it('loja certa mas id de OUTRA loja/conta na URL: nunca 2xx e nunca a sentinela', async () => {
    const falhas: string[] = []
    for (const r of escopoLoja().filter((x) => x.url.includes(':'))) {
      for (const chave of ['B', 'A2']) {
        const res = await bater(gerenteA1, lojaA1, r.metodo, preencher(r.url, chave))
        if (res.status < 400 || res.status >= 500 || res.body.includes(SENTINELA)) {
          falhas.push(`${r.metodo} ${r.url} [${chave}] -> ${res.status}`)
        }
      }
    }
    expect(falhas).toEqual([])
  }, 600_000)

  it('listas e relatorios da loja A1 nunca trazem dado da B nem da A2 (gerente preso a A1)', async () => {
    const falhas: string[] = []
    for (const r of escopoLoja().filter((x) => x.metodo === 'GET' && !x.url.includes(':'))) {
      const res = await bater(gerenteA1, lojaA1, 'GET', r.url)
      if (res.body.includes(SENTINELA)) falhas.push(`${r.url} vazou a sentinela`)
      for (const id of Object.values(alheio)) if (res.body.includes(id)) falhas.push(`${r.url} vazou o id ${id}`)
    }
    expect(falhas).toEqual([])
  }, 300_000)

  it('dono da conta A em "todas as lojas" (sem x-loja-id) nunca ve a conta B', async () => {
    const falhas: string[] = []
    for (const r of escopoLoja().filter((x) => x.metodo === 'GET' && !x.url.includes(':'))) {
      const res = await bater(donoA, null, 'GET', r.url)
      for (const chave of ['clientesB', 'conversasB', 'pedidosB', 'pessoasB', 'zonasB', 'caixaB']) {
        if (res.body.includes(alheio[chave]!)) falhas.push(`${r.url} vazou ${chave}`)
      }
      if (res.body.includes(`${SENTINELA}-B`)) falhas.push(`${r.url} vazou o pedido da B`)
    }
    expect(falhas).toEqual([])
  }, 300_000)
})
