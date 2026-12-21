// Loja sem motoboy próprio (patricia, fase 1): a semana inteira passa só com entregador de aplicativo.
// Zona sem repasse, pedido de entrega pronto, saída por aplicativo e entrega, sem o app exigir motoboy
// cadastrado, sem criar linha de acerto e sem mostrar repasse. Só lê o despacho: não testa o modo
// de despacho (fila por loja ou esteira única), que é assunto da frente F2.
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { despachoRoutes } from './routes'
// Harness de teste: a semana atravessa vários módulos (única exceção à fronteira).
import { zonasEntregaRoutes } from '../zonas_entrega/routes'
import { pedidosRoutes } from '../pedidos/routes'
import { onboardingRoutes } from '../onboarding/routes'
import { criarContasPagarRoutes } from '../contas_pagar/routes'
import { cifra } from '../contas_pagar/test/apoio'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

type Prefixo = 'zonas' | 'despacho' | 'pedidos' | 'onboarding' | 'contas-pagar'

d('semana de uma loja sem motoboy próprio (só entregador de aplicativo)', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', conta = '', loja = ''
  let zona = ''
  const entregues: string[] = []

  const chamar = (prefixo: Prefixo, metodo: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({
      method: metodo, url: `/v1/${prefixo}${url}`, payload,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
    })

  async function pedidoPronto(zonaId: string | null, taxa: number): Promise<string> {
    return (await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, taxa_entrega_centavos,
                                   total_centavos, zona_id, forma_pagamento)
       values ($1,$2,'pronto','entrega',12000,$3,12000+$3,$4,'pix') returning id`,
      [loja, `S${randomUUID().slice(0, 8)}`, taxa, zonaId],
    )).rows[0]!.id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi, logger: criarLogger('semana-sem-motoboy', 'error'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'zonas', plugin: zonasEntregaRoutes },
        { prefixo: 'despacho', plugin: despachoRoutes },
        { prefixo: 'pedidos', plugin: pedidosRoutes },
        { prefixo: 'onboarding', plugin: onboardingRoutes },
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(cifra) },
      ],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('a loja não tem nenhum motoboy e o onboarding não cobra um', async () => {
    const n = (await poolSuper.query<{ n: number }>('select count(*)::int as n from public.motoboys where loja_id = $1', [loja])).rows[0]!.n
    expect(n).toBe(0)
    const r = await chamar('onboarding', 'GET', '/')
    expect(r.statusCode, r.body).toBe(200)
    const etapa = r.json().etapas.find((e: { chave: string }) => e.chave === 'motoboy')
    expect(etapa).toMatchObject({ opcional: true, concluida: false })
    expect(r.json().etapas.filter((e: { opcional: boolean }) => !e.opcional).map((e: { chave: string }) => e.chave)).not.toContain('motoboy')
  })

  it('zona sem repasse: cria com valor do motoboy 0 e lista com 0', async () => {
    const r = await chamar('zonas', 'POST', '/', {
      tipo: 'bairro', nome: 'Moema', bairro: 'Moema', taxa_cliente_centavos: 700, valor_motoboy_centavos: 0,
    })
    expect(r.statusCode, r.body).toBe(201)
    zona = r.json().id
    expect(r.json().valor_motoboy_centavos).toBe(0)
  })

  it('despacho abre sem motoboy e o pedido pronto sai por aplicativo, sem atribuir ninguém', async () => {
    const p = await pedidoPronto(zona, 700)
    const painel = await chamar('despacho', 'GET', '/')
    expect(painel.statusCode, painel.body).toBe(200)
    expect(painel.json().motoboys).toEqual([])
    const pronto = painel.json().pedidos_prontos.find((x: { pedido_id: string }) => x.pedido_id === p)
    expect(pronto).toMatchObject({ valor_motoboy_centavos: 0, zona_nome: 'Moema', motoboy_id: null, fora_da_area: false })

    const seletor = await chamar('despacho', 'GET', '/seletor')
    expect(seletor.json().itens).toEqual([])

    // Sem motoboy e sem marcar aplicativo, o pedido não sai.
    expect((await chamar('despacho', 'POST', `/pedidos/${p}/sair`)).json().error.code).toBe('motoboy_obrigatorio')
    const sai = await chamar('despacho', 'POST', `/pedidos/${p}/sair`, { por_aplicativo: true })
    expect(sai.statusCode, sai.body).toBe(200)
    const naRua = (await chamar('despacho', 'GET', '/')).json().pedidos_na_rua.find((x: { pedido_id: string }) => x.pedido_id === p)
    expect(naRua).toMatchObject({ por_aplicativo: true, motoboy_id: null, status: 'saiu_entrega', valor_motoboy_centavos: 0 })

    // A entrega fecha o pedido pelo fluxo normal de status.
    const entrega = await chamar('pedidos', 'POST', `/${p}/status`, { para: 'entregue', forma_pagamento: 'dinheiro' })
    expect(entrega.statusCode, entrega.body).toBe(200)
    expect(entrega.json().status).toBe('entregue')
    entregues.push(p)
  })

  it('a semana: vários pedidos, inclusive fora da área, saem por aplicativo e fecham', async () => {
    for (let dia = 0; dia < 5; dia++) {
      const p = await pedidoPronto(zona, 700)
      expect((await chamar('despacho', 'POST', `/pedidos/${p}/sair`, { por_aplicativo: true })).statusCode).toBe(200)
      expect((await chamar('pedidos', 'POST', `/${p}/status`, { para: 'entregue', forma_pagamento: 'dinheiro' })).statusCode).toBe(200)
      entregues.push(p)
    }
    // Bairro sem zona e sem taxa: o app pede confirmação e depois deixa sair por aplicativo.
    const fora = await pedidoPronto(null, 0)
    const barrado = await chamar('despacho', 'POST', `/pedidos/${fora}/sair`, { por_aplicativo: true })
    expect(barrado.statusCode).toBe(422)
    expect(barrado.json().error.code).toBe('fora_da_area_sem_taxa')
    const ok = await chamar('despacho', 'POST', `/pedidos/${fora}/sair`, { por_aplicativo: true, confirmar_fora_da_area: true })
    expect(ok.statusCode, ok.body).toBe(200)
    expect((await chamar('pedidos', 'POST', `/${fora}/status`, { para: 'entregue', forma_pagamento: 'dinheiro' })).statusCode).toBe(200)
    entregues.push(fora)

    const linhas = (await poolSuper.query<{ status: string; motoboy_id: string | null; entrega_por_aplicativo: boolean }>(
      'select status, motoboy_id, entrega_por_aplicativo from public.pedidos where id = any($1)', [entregues])).rows
    expect(linhas).toHaveLength(7)
    expect(linhas.every((l) => l.status === 'entregue' && l.motoboy_id === null && l.entrega_por_aplicativo)).toBe(true)
  })

  it('o acerto fica vazio: nenhum repasse, nenhum lançamento, nenhum motoboy criado por tabela', async () => {
    const hoje = new Date().toISOString().slice(0, 10)
    const de = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)
    const conta1 = await chamar('contas-pagar', 'GET', `/acertos/conta?de=${de}&ate=${hoje}`)
    expect(conta1.statusCode, conta1.body).toBe(200)
    expect(conta1.json().motoboys).toEqual([])
    expect(conta1.json().total_centavos).toBe(0)
    const loj = await chamar('contas-pagar', 'GET', `/acertos?de=${de}&ate=${hoje}`)
    expect(loj.statusCode).toBe(200)
    expect(loj.json().linhas).toEqual([])
    const lanc = (await poolSuper.query<{ n: number }>('select count(*)::int as n from public.motoboy_lancamentos where loja_id = $1', [loja])).rows[0]!.n
    expect(lanc).toBe(0)
    const m = (await poolSuper.query<{ n: number }>('select count(*)::int as n from public.motoboys where loja_id = $1', [loja])).rows[0]!.n
    expect(m).toBe(0)
  })
})
