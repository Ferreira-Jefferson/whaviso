// Leva 9 (L9C): o acerto do motoboy dá o mesmo resultado em qualquer hora.
// Regra única: Entregue para Problema mantém o pagamento (o motoboy foi), tanto antes quanto depois
// de o acerto materializar a entrega. E dia com todas as entregas estornadas não conta como trabalhado.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { pedidosRoutes } from '../src/modules/pedidos'
import { criarContasPagarRoutes } from '../src/modules/contas_pagar'
import { criarCifra } from '@whaviso/shared/cifra'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})
const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[acerto_motoboy_consistencia] banco inacessivel: integracao PULADA.')

const hoje = new Date().toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })

d('acerto do motoboy: mesma regra em qualquer hora', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = ''
  let loja = ''
  let zona = ''
  let porEntrega = ''
  let fixoDia = ''

  const chamar = async (metodo: 'GET' | 'POST', url: string, payload?: unknown) => {
    const r = await app.inject({
      method: metodo, url,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      ...(payload === undefined ? {} : { payload: payload as object }),
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
    return { status: r.statusCode, corpo: (r.body ? r.json() : null) as any }
  }
  const acerto = async (motoboy: string) => {
    const r = await chamar('GET', `/v1/contas-pagar/acertos?de=${hoje}&ate=${hoje}`)
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    return r.corpo.linhas.find((l: { motoboy_id: string }) => l.motoboy_id === motoboy) as {
      total_centavos: number; qtd_entregas: number; dias_trabalhados: number; ajustes_centavos: number
    } | undefined
  }
  const pedido = async (codigo: string, motoboy: string) => (await poolSuper.query<{ id: string }>(
    `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, total_centavos,
            motoboy_id, zona_id, entregue_em)
     values ($1, $2, 'entregue', 'entrega', 3000, 3000, $3, $4, now()) returning id`,
    [loja, codigo, motoboy, zona])).rows[0]!.id
  const status = (id: string, para: string, extra: Record<string, unknown> = {}) =>
    chamar('POST', `/v1/pedidos/${id}/status`, { para, ...extra })
  const novoMotoboy = async (nome: string, regime: string) => {
    const cargo = (await poolSuper.query<{ id: string }>(
      "select id from public.cargos where chave = 'motoboy' and loja_id is null")).rows[0]!.id
    const pessoa = (await poolSuper.query<{ id: string }>(
      'insert into public.pessoas (loja_id, nome, cargo_id) values ($1, $2, $3) returning id', [loja, nome, cargo])).rows[0]!.id
    return (await poolSuper.query<{ id: string }>(
      `insert into public.motoboys (loja_id, pessoa_id, nome, regime_pagamento, periodicidade_fixo, valor_fixo_centavos)
       values ($1, $2, $3, $4::regime_pagamento, 'dia', 5000) returning id`, [loja, pessoa, nome, regime])).rows[0]!.id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('acerto-consistencia', 'silent'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'pedidos', plugin: pedidosRoutes },
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(criarCifra('master-key-l9c-0123456789-abcdefghijkl')) },
      ],
    })
    await app.ready()
    zona = (await poolSuper.query<{ id: string }>(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1, 'Centro', 'bairro', 'Centro', 500, 700) returning id`, [loja])).rows[0]!.id
    porEntrega = await novoMotoboy('Por entrega', 'por_entrega')
    fixoDia = await novoMotoboy('Fixo dia', 'fixo')
  })
  afterAll(async () => {
    await app.close()
    await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [loja]).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('Entregue para Problema paga a entrega igual antes e depois de o acerto materializar', async () => {
    // Antes de materializar: ninguém abriu o acerto ainda.
    const a = await pedido('CP-1', porEntrega)
    expect((await status(a, 'problema', { motivo: 'Cliente reclamou' })).status).toBe(200)
    expect(await acerto(porEntrega)).toMatchObject({ qtd_entregas: 1, total_centavos: 700 })

    // Depois de materializar: o acerto já foi aberto quando o pedido vai para Problema.
    const b = await pedido('CP-2', porEntrega)
    expect((await acerto(porEntrega))!.total_centavos).toBe(1400)
    expect((await status(b, 'problema', { motivo: 'Cliente reclamou' })).status).toBe(200)
    expect(await acerto(porEntrega)).toMatchObject({ qtd_entregas: 2, total_centavos: 1400, ajustes_centavos: 0 })
  })

  it('Problema que volta para a operação desfaz a entrega, antes e depois de materializar', async () => {
    const c = await pedido('CP-3', porEntrega)
    await status(c, 'problema', { motivo: 'Errou o pedido' })
    // Ainda sem materializar: sai de Problema para Pronto e o pedido não conta.
    expect((await status(c, 'pronto')).status).toBe(200)
    expect((await acerto(porEntrega))!.total_centavos).toBe(1400)

    const e = await pedido('CP-4', porEntrega)
    expect((await acerto(porEntrega))!.total_centavos).toBe(2100)
    await status(e, 'problema', { motivo: 'Errou o pedido' })
    expect((await status(e, 'pronto')).status).toBe(200)
    expect(await acerto(porEntrega)).toMatchObject({ ajustes_centavos: -700, total_centavos: 1400 })
  })

  it('Problema que volta para Entregue não duplica o pagamento', async () => {
    const f = await pedido('CP-5', porEntrega)
    expect((await acerto(porEntrega))!.total_centavos).toBe(2100)
    await status(f, 'problema', { motivo: 'Reclamou' })
    expect((await status(f, 'entregue', { forma_pagamento: 'dinheiro' })).status).toBe(200)
    expect((await acerto(porEntrega))!.total_centavos).toBe(2100)
  })

  it('fixo por dia: estornar todas as entregas do dia tira o dia trabalhado', async () => {
    const g = await pedido('CP-6', fixoDia)
    expect(await acerto(fixoDia)).toMatchObject({ qtd_entregas: 1, dias_trabalhados: 1, total_centavos: 5000 })
    expect((await status(g, 'pronto', { confirmar_voltar_entregue: true })).status).toBe(200)
    const depois = await acerto(fixoDia)
    expect(depois).toMatchObject({ qtd_entregas: 0, dias_trabalhados: 0, ajustes_centavos: 0 })
    // Fixo não paga por entrega: o estorno não gera ajuste negativo (L10C).
    expect(depois!.total_centavos).toBe(0)
  })
})
