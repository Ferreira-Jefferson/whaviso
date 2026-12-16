// Fase 3 das personas (verificacao V8): o dia inteiro do dinheiro, de ponta a ponta, na api.
// Caixa (abrir, Pix, dinheiro com troco, fiado, salao, sangria, fechar e bater), relatorio que bate
// com o caixa e o acerto do motoboy depois de voltar um pedido de Entregue (Mover livre).
// Cruza modulos de proposito, por isso mora em test/ e nao dentro de um modulo.
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { caixaRoutes } from '../src/modules/caixa'
import { salaoRoutes } from '../src/modules/salao'
import { pedidosRoutes } from '../src/modules/pedidos'
import { relatoriosRoutes } from '../src/modules/relatorios'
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
if (!online) console.warn('[fase3_dinheiro_do_dia] banco inacessivel: integracao PULADA.')

const hoje = new Date().toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })
const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

d('fase 3: o dia do dinheiro (caixa, relatorio e acerto do motoboy)', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string
  let loja: string
  let outraLoja: string
  const lojas: string[] = []

  const chamar = async (
    metodo: 'GET' | 'POST',
    url: string,
    payload?: unknown,
    quem: string = dono,
    lojaId: string = loja,
  ) => {
    const r = await app.inject({
      method: metodo, url,
      headers: { authorization: `Bearer ${quem}`, 'x-loja-id': lojaId },
      ...(payload === undefined ? {} : { payload: payload as object }),
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
    return { status: r.statusCode, corpo: (r.body ? r.json() : null) as any }
  }

  async function pedido(
    codigo: string,
    total: number,
    o: {
      forma?: string | null; status?: string; troco?: number; motoboy?: string; zona?: string
      sinal?: number; entregueEm?: string; modalidade?: string
    } = {},
  ): Promise<string> {
    const status = o.status ?? 'entregue'
    const r = await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, forma_pagamento, troco_para_centavos,
              subtotal_centavos, total_centavos, motoboy_id, zona_id, sinal_centavos, entregue_em, problema_motivo)
       values ($1, $2, $3::status_pedido, $4::modalidade_pedido, $5, $6, $7, $7, $8, $9, $10,
               case when $3::status_pedido = 'entregue' then coalesce($11::timestamptz, now()) end,
               case when $3::status_pedido = 'problema' then 'teste' end)
       returning id`,
      [loja, codigo, status, o.modalidade ?? 'entrega', o.forma ?? null, o.troco ?? null, total,
        o.motoboy ?? null, o.zona ?? null, o.sinal ?? 0, o.entregueEm ?? null],
    )
    return r.rows[0]!.id
  }

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    outraLoja = await criarLoja(conta)
    lojas.push(loja, outraLoja)
    await criarMembro(conta, dono, 'dono', null)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('fase3-dinheiro', 'silent'),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'caixa', plugin: caixaRoutes },
        { prefixo: 'salao', plugin: salaoRoutes },
        { prefixo: 'pedidos', plugin: pedidosRoutes },
        { prefixo: 'relatorios', plugin: relatoriosRoutes },
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(criarCifra('master-key-fase3-0123456789-abcdefghij')) },
      ],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    for (const l of lojas) {
      await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.caixas where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.acertos_motoboy where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.comandas where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  describe('caixa: o dia inteiro e o valor que bate', () => {
    it('abre, vende por Pix, dinheiro com troco, fiado, salao e sangria; fecha batendo; o relatorio confere', async () => {
      const abrir = await chamar('POST', '/v1/caixa/abrir', { saldo_inicial_centavos: 10000 })
      expect(abrir.status).toBe(201)
      const caixaId = abrir.corpo.id as string

      // Delivery: Pix 30,00; dinheiro 37,50 em que o cliente paga com 50,00 (troco 12,50); fiado 20,00.
      await pedido('V8-PIX', 3000, { forma: 'pix' })
      await pedido('V8-DIN', 3750, { forma: 'dinheiro', troco: 5000 })
      const fiadoId = await pedido('V8-FIADO', 2000, { forma: 'dinheiro' })
      await pedido('V8-PROB', 4500, { forma: 'pix', status: 'problema' })

      // Salao: a atendente fecha uma comanda em dinheiro e o caixa aberto recebe o valor.
      const cat = (await poolSuper.query<{ id: string }>(
        `insert into public.categorias (loja_id, nome) values ($1, 'Salao') returning id`, [loja])).rows[0]!.id
      const item = (await poolSuper.query<{ id: string }>(
        `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1, $2, 'Prato', 1200) returning id`,
        [loja, cat])).rows[0]!.id
      const mesa = (await chamar('POST', '/v1/salao/mesas', { nome: 'Mesa V8' })).corpo.id as string
      const comanda = (await chamar('POST', '/v1/salao/comandas', { mesa_id: mesa })).corpo.id as string
      expect((await chamar('POST', `/v1/salao/comandas/${comanda}/itens`, { item_id: item, quantidade: 1 })).status).toBe(200)
      const fechou = await chamar('POST', `/v1/salao/comandas/${comanda}/fechar`, { forma_pagamento: 'dinheiro' })
      expect(fechou.status, JSON.stringify(fechou.corpo)).toBe(200)

      // O caixa ja mostra a comanda sem recarregar nada: so consultar de novo.
      let rel = (await chamar('GET', `/v1/caixa/${caixaId}/relatorio`)).corpo
      expect(rel.por_origem.salao).toBe(1200)

      // Balcao Pix 8,00, balcao dinheiro 25,00 e sangria de 40,00 (dono leva dinheiro para o banco).
      expect((await chamar('POST', `/v1/caixa/${caixaId}/movimentos`, { tipo: 'venda', forma_pagamento: 'pix', valor_centavos: 800 })).status).toBe(201)
      expect((await chamar('POST', `/v1/caixa/${caixaId}/movimentos`, { tipo: 'venda', forma_pagamento: 'dinheiro', valor_centavos: 2500 })).status).toBe(201)
      expect((await chamar('POST', `/v1/caixa/${caixaId}/movimentos`, { tipo: 'sangria', valor_centavos: 4000, motivo: 'Levou ao banco' })).status).toBe(201)

      // Fiado: marcado, fora do recebido; baixa em dinheiro entra na gaveta.
      expect((await chamar('POST', `/v1/caixa/fiado/${fiadoId}`)).status).toBe(201)
      rel = (await chamar('GET', `/v1/caixa/${caixaId}/relatorio`)).corpo
      // Gaveta: 10000 + 3750 (o troco nao entra: so o valor do pedido) + 1200 + 2500 - 4000.
      expect(rel.saldo_esperado_dinheiro_centavos).toBe(13450)
      expect(rel.pedidos_por_forma).toMatchObject({ dinheiro: 3750, pix: 3000 })
      expect(rel.fiado_em_aberto_centavos).toBe(2000)
      expect(rel.pedidos_com_problema.qtd).toBe(1)

      expect((await chamar('POST', `/v1/caixa/fiado/${fiadoId}/baixa`, { forma_pagamento: 'dinheiro' })).status).toBe(200)
      rel = (await chamar('GET', `/v1/caixa/${caixaId}/relatorio`)).corpo
      expect(rel.saldo_esperado_dinheiro_centavos).toBe(15450)
      // Recebido: Pix 3000+800, dinheiro 3750+1200+2500+2000 = 13250 no total.
      expect(rel.total_recebido_centavos).toBe(3000 + 800 + 3750 + 1200 + 2500 + 2000)

      // Relatorio de formas de pagamento do dia: mesmos valores do caixa, por forma.
      const formas = (await chamar('GET', `/v1/relatorios/formas-pagamento?de=${hoje}&ate=${hoje}`)).corpo
      const porForma = Object.fromEntries(formas.linhas.map((l: { forma: string; valor_centavos: number }) => [l.forma, l.valor_centavos]))
      expect(porForma.pix).toBe(3800)
      expect(porForma.dinheiro).toBe(3750 + 1200 + 2500 + 2000)
      expect(formas.total_centavos).toBe(rel.total_recebido_centavos)

      // Fecha informando o que contou na gaveta: bate, diferenca zero.
      const f = await chamar('POST', `/v1/caixa/${caixaId}/fechar`, { saldo_informado_centavos: 15450 })
      expect(f.status).toBe(200)
      expect(f.corpo.saldo_calculado_centavos).toBe(15450)
      expect(f.corpo.diferenca_centavos).toBe(0)
      // Depois de fechado o caixa fica como estava: o mesmo relatorio.
      rel = (await chamar('GET', `/v1/caixa/${caixaId}/relatorio`)).corpo
      expect(rel.saldo_esperado_dinheiro_centavos).toBe(15450)
    })

    it('fechar com quebra de caixa: a diferenca negativa aparece e o caixa nao reabre', async () => {
      const caixaId = (await chamar('POST', '/v1/caixa/abrir', { saldo_inicial_centavos: 5000 })).corpo.id as string
      expect((await chamar('POST', `/v1/caixa/${caixaId}/movimentos`, { tipo: 'venda', forma_pagamento: 'dinheiro', valor_centavos: 3000 })).status).toBe(201)
      const f = await chamar('POST', `/v1/caixa/${caixaId}/fechar`, { saldo_informado_centavos: 7500 })
      expect(f.corpo.diferenca_centavos).toBe(-500)
      expect((await chamar('POST', `/v1/caixa/${caixaId}/movimentos`, { tipo: 'sangria', valor_centavos: 100 })).corpo.error.code).toBe('caixa_fechado')
    })

    it('fechamento com sinal de encomenda e fiado no mesmo dia: o sinal nao soma duas vezes e o fiado so entra na baixa', async () => {
      const caixaId = (await chamar('POST', '/v1/caixa/abrir', { saldo_inicial_centavos: 0 })).corpo.id as string
      // Encomenda de 150,00 em Pix com sinal de 75,00 ja recebido; entregue hoje.
      await pedido('V8-ENC', 15000, { forma: 'pix', sinal: 7500 })
      // Fiado de 20,00 do mesmo dia.
      const fiado = await pedido('V8-FIA2', 2000, { forma: 'dinheiro' })
      expect((await chamar('POST', `/v1/caixa/fiado/${fiado}`)).status).toBe(201)

      let rel = (await chamar('GET', `/v1/caixa/${caixaId}/relatorio`)).corpo
      expect(rel.total_recebido_centavos).toBe(15000)
      expect(rel.pedidos_por_forma.pix).toBe(15000)
      expect(rel.fiado_em_aberto_centavos).toBe(2000)
      expect(rel.saldo_esperado_dinheiro_centavos).toBe(0)

      await chamar('POST', `/v1/caixa/fiado/${fiado}/baixa`, { forma_pagamento: 'pix' })
      rel = (await chamar('GET', `/v1/caixa/${caixaId}/relatorio`)).corpo
      expect(rel.total_recebido_centavos).toBe(17000)
      expect(rel.fiado_em_aberto_centavos).toBe(0)
      // Baixa por Pix nao mexe na gaveta de dinheiro.
      expect(rel.saldo_esperado_dinheiro_centavos).toBe(0)
      const f = await chamar('POST', `/v1/caixa/${caixaId}/fechar`, { saldo_informado_centavos: 0 })
      expect(f.corpo.diferenca_centavos).toBe(0)
    })
  })

  describe('acerto do motoboy depois de voltar um pedido de Entregue', () => {
    let zona = ''
    let motoboy = ''
    const acerto = async (de = hoje, ate = hoje) => {
      const r = await chamar('GET', `/v1/contas-pagar/acertos?de=${de}&ate=${ate}`)
      expect(r.status, JSON.stringify(r.corpo)).toBe(200)
      return r.corpo.linhas.find((l: { motoboy_id: string }) => l.motoboy_id === motoboy) as {
        total_centavos: number; entregas_centavos: number; ajustes_centavos: number; qtd_entregas: number; pago: boolean
      }
    }
    const status = (id: string, para: string, extra: Record<string, unknown> = {}) =>
      chamar('POST', `/v1/pedidos/${id}/status`, { para, ...extra })

    beforeAll(async () => {
      zona = (await poolSuper.query<{ id: string }>(
        `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
         values ($1, 'Centro', 'bairro', 'Centro', 500, 700) returning id`, [loja])).rows[0]!.id
      const cargo = (await poolSuper.query<{ id: string }>(
        "select id from public.cargos where chave = 'motoboy' and loja_id is null")).rows[0]!.id
      const pessoa = (await poolSuper.query<{ id: string }>(
        'insert into public.pessoas (loja_id, nome, cargo_id) values ($1, $2, $3) returning id', [loja, 'Moto V8', cargo])).rows[0]!.id
      motoboy = (await poolSuper.query<{ id: string }>(
        `insert into public.motoboys (loja_id, pessoa_id, nome, regime_pagamento) values ($1, $2, 'Moto V8', 'por_entrega') returning id`,
        [loja, pessoa])).rows[0]!.id
    })

    it('voltar de Entregue estorna o valor no acerto da semana e entregar de novo devolve (uma vez so)', async () => {
      const a = await pedido('AC-1', 3000, { forma: 'pix', motoboy, zona })
      await pedido('AC-2', 3000, { forma: 'pix', motoboy, zona })
      await pedido('AC-3', 3000, { forma: 'pix', motoboy, zona })
      // A semana inteira, como a dona abre a tela de acerto.
      const semana = await acerto(somarDias(hoje, -6), hoje)
      expect(semana).toMatchObject({ qtd_entregas: 3, entregas_centavos: 2100, ajustes_centavos: 0, total_centavos: 2100 })

      // Sem confirmar, o Mover recusa; confirmando, tira o pedido do caixa e estorna o acerto.
      expect((await status(a, 'pronto')).corpo.error.code).toBe('confirmar_voltar_entregue')
      expect((await acerto(somarDias(hoje, -6), hoje)).total_centavos).toBe(2100)
      expect((await status(a, 'pronto', { confirmar_voltar_entregue: true })).status).toBe(200)
      expect(await acerto(somarDias(hoje, -6), hoje)).toMatchObject({ ajustes_centavos: -700, total_centavos: 1400 })

      // Entregar de novo (pelo Mover, de pronto para entregue) devolve o valor, sem duplicar.
      expect((await status(a, 'entregue')).status).toBe(200)
      expect(await acerto(somarDias(hoje, -6), hoje)).toMatchObject({ ajustes_centavos: 0, total_centavos: 2100 })
    })

    it('voltar antes do acerto materializar: o pedido nem entra no acerto', async () => {
      const antes = await acerto(somarDias(hoje, -6), hoje)
      const p = await pedido('AC-4', 3000, { forma: 'pix', motoboy, zona })
      expect((await status(p, 'pronto', { confirmar_voltar_entregue: true })).status).toBe(200)
      const depois = await acerto(somarDias(hoje, -6), hoje)
      expect(depois.total_centavos).toBe(antes.total_centavos)
    })

    it('voltar um pedido de um dia que ja foi pago: o estorno cai no proximo acerto, nao some', async () => {
      // Uma entrega de hoje entra no acerto e a dona paga o dia de hoje.
      const p = await pedido('AC-5', 3000, { forma: 'pix', motoboy, zona })
      const antes = await acerto(hoje, hoje)
      const pagar = await chamar('POST', '/v1/contas-pagar/acertos/pagar', {
        motoboy_id: motoboy, de: hoje, ate: hoje, total_centavos: antes.total_centavos,
      })
      expect(pagar.status, JSON.stringify(pagar.corpo)).toBe(200)

      // Depois do pagamento, a dona volta esse pedido de Entregue: o motoboy recebeu 7,00 a mais.
      expect((await status(p, 'pronto', { confirmar_voltar_entregue: true })).status).toBe(200)

      // O acerto ja pago nao muda (e um comprovante).
      const pago = await poolSuper.query<{ total: number }>(
        "select total_pago_centavos as total from public.acertos_motoboy where motoboy_id = $1 and status = 'pago'", [motoboy])
      expect(pago.rows[0]!.total).toBe(antes.total_centavos)

      // O estorno de -700 precisa aparecer no acerto seguinte, para ser descontado.
      const amanha = somarDias(hoje, 1)
      const proximo = await acerto(amanha, somarDias(hoje, 7))
      expect(proximo, 'o estorno do pedido voltado nao apareceu em nenhum acerto futuro').toBeDefined()
      expect(proximo.ajustes_centavos).toBe(-700)
    })

    it('Entregue para Problema nao estorna: o motoboy foi, a reclamacao e depois (decisao do Mover livre)', async () => {
      const p = await pedido('AC-6', 3000, { forma: 'pix', motoboy, zona })
      const antes = await acerto(somarDias(hoje, -6), hoje)
      expect((await status(p, 'problema', { motivo: 'Cliente reclamou' })).status).toBe(200)
      expect((await acerto(somarDias(hoje, -6), hoje)).total_centavos).toBe(antes.total_centavos)
    })

    it('outra loja da mesma conta nao ve o motoboy nem o estorno', async () => {
      const r = await chamar('GET', `/v1/contas-pagar/acertos?de=${hoje}&ate=${hoje}`, undefined, dono, outraLoja)
      expect(r.status).toBe(200)
      expect(r.corpo.linhas.find((l: { motoboy_id: string }) => l.motoboy_id === motoboy)).toBeUndefined()
    })
  })

  it('sanidade: usa um uuid valido para pedido inexistente (404)', async () => {
    const r = await chamar('POST', `/v1/pedidos/${randomUUID()}/status`, { para: 'pronto' })
    expect(r.status).toBe(404)
  })
})
