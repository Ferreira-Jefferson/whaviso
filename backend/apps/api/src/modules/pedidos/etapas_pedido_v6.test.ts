// V6 (leva 8): fecha os pontos "nao_testado" das etapas pedido_mao, pedido_plataforma e
// pedido_problema (Kenji e Patricia) e confere o caminho do dono: pedido certo, pedido errado,
// cancelamento, Mover livre e codigo com a sigla da loja.
//   - Kenji: pedido a mao nas DUAS lojas da mesma conta, com troco e pagamento;
//   - Kenji: fila unica da loja com WhatsApp, iFood e balcao juntos, filtro por origem, so da loja;
//   - Kenji e Patricia: cancelar (Marcar como problema) e o valor pago que precisa voltar ao cliente.
// So ate a fronteira: o estorno do Pix e o dinheiro devolvido na mao acontecem fora do sistema.
import { Writable } from 'node:stream'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarCifra } from '@whaviso/shared/cifra'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarCaixaRoutes } from '../caixa/routes'
import { criarPedidosRoutes } from './routes'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})
const cifra = criarCifra('master-key-de-teste-etapas-v6-0123456789')
const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/etapas_v6] banco inacessivel: integracao PULADA.')

interface Loja { id: string; sigla: string; item: string; cliente: string; endereco: string }

d('etapas de pedido: mao, plataforma e problema (Kenji e Patricia)', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono: string
  let donoOutro: string
  let lojaOutraConta: string
  let L1: Loja
  let L2: Loja
  const lojas: string[] = []

  async function semear(id: string, nomeItem: string, bairro: string): Promise<Loja> {
    const sigla = (await poolSuper.query('select sigla from public.lojas where id = $1', [id])).rows[0].sigla as string
    const cat = (await poolSuper.query('insert into public.categorias (loja_id, nome) values ($1, $2) returning id', [id, 'Lanches'])).rows[0].id
    const item = (await poolSuper.query(
      'insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,$3,$4) returning id', [id, cat, nomeItem, 3000],
    )).rows[0].id
    const tel = `+55119999${Math.floor(10000 + Math.random() * 89999)}`
    const cliente = (await poolSuper.query(
      'insert into public.clientes (loja_id, telefone_hash, telefone_cifrado, nome) values ($1,$2,$3,$4) returning id',
      [id, cifra.hashTelefone(tel), cifra.cifrar(Buffer.from(tel)), 'Dona Lourdes'],
    )).rows[0].id
    const endereco = (await poolSuper.query(
      'insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro) values ($1,$2,$3,$4,$5) returning id',
      [id, cliente, 'Rua das Flores', '10', bairro],
    )).rows[0].id
    return { id, sigla, item, cliente, endereco }
  }

  const como = (user: string, loja: string) => ({ authorization: `Bearer ${user}`, 'x-loja-id': loja })
  async function pedidos(loja: string, metodo: 'GET' | 'POST', url: string, corpo?: unknown, user = dono) {
    const r = await app.inject({ method: metodo, url: `/v1/pedidos${url}`, headers: como(user, loja), ...(corpo === undefined ? {} : { payload: corpo as object }) })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
    return { status: r.statusCode, corpo: (r.body ? r.json() : null) as any }
  }
  async function caixa(loja: string, metodo: 'GET' | 'POST', url: string, corpo?: unknown) {
    const r = await app.inject({ method: metodo, url: `/v1/caixa${url}`, headers: como(dono, loja), ...(corpo === undefined ? {} : { payload: corpo as object }) })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
    return { status: r.statusCode, corpo: r.json() as any }
  }
  const corpo = (l: Loja, extra: Record<string, unknown> = {}) => ({
    cliente_id: l.cliente, modalidade: 'entrega', endereco_id: l.endereco, taxa_entrega_centavos: 500,
    itens: [{ item_id: l.item, quantidade: 2 }], ...extra, // total = 2 x 30,00 + 5,00 = 6500
  })
  const criar = async (l: Loja, extra: Record<string, unknown> = {}) => {
    const r = await pedidos(l.id, 'POST', '/', corpo(l, extra))
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    return r.corpo as { id: string; codigo: string; total_centavos: number }
  }
  const inserirDeCanal = async (l: Loja, codigo: string, origem: 'whatsapp' | 'ifood' | 'outro' | 'manual') =>
    (await poolSuper.query(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, origem, subtotal_centavos, total_centavos)
       values ($1, $2, 'novo', 'retirada', $3::origem_pedido, 4000, 4000) returning id`, [l.id, codigo, origem],
    )).rows[0].id as string

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    donoOutro = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    const contaOutra = await criarConta(cen, donoOutro)
    const l1 = await criarLoja(conta)
    const l2 = await criarLoja(conta)
    lojaOutraConta = await criarLoja(contaOutra)
    lojas.push(l1, l2, lojaOutraConta)
    await criarMembro(conta, dono, 'dono', null)
    await criarMembro(contaOutra, donoOutro, 'dono', null)
    // Duas lojas da mesma conta com a mesma sigla seriam o bug do codigo repetido; garante siglas distintas.
    L1 = await semear(l1, 'Burger', 'Centro')
    L2 = await semear(l2, 'Pastel', 'Limão')
    app = await construirApp({
      env, pool: poolApi, logger: criarLogger('etapas-v6', 'info', new Writable({ write(_c: Buffer, _e, cb) { cb() } })),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'pedidos', plugin: criarPedidosRoutes(cifra) },
        { prefixo: 'caixa', plugin: criarCaixaRoutes() },
      ],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of lojas) {
      await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', [l]).catch(() => undefined)
      await poolSuper.query('delete from public.caixas where loja_id = $1', [l]).catch(() => undefined)
      await poolSuper.query('delete from public.pagamentos where loja_id = $1', [l]).catch(() => undefined)
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => undefined)
      await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [l]).catch(() => undefined)
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [l]).catch(() => undefined)
    }
    await limpar(cen)
    await fecharPools()
  })

  describe('Kenji: pedido a mao nas duas lojas, com troco e pagamento', () => {
    it('cada loja leva a sua sigla no codigo e o pedido so existe na loja onde foi lancado', async () => {
      expect(L1.sigla).not.toBe(L2.sigla)
      const a = await criar(L1, { forma_pagamento: 'dinheiro', troco_para_centavos: 10000 })
      const b = await criar(L2, { forma_pagamento: 'pix' })
      expect(a.codigo.startsWith(`${L1.sigla}-`)).toBe(true)
      expect(b.codigo.startsWith(`${L2.sigla}-`)).toBe(true)
      expect(a.codigo).not.toBe(b.codigo)
      // O mesmo dono, com a outra loja ativa, nao enxerga o pedido (404): nunca mistura as lojas.
      expect((await pedidos(L2.id, 'GET', `/${a.id}`)).status).toBe(404)
      expect((await pedidos(L1.id, 'GET', `/${b.id}`)).status).toBe(404)
      // Outra conta nao ve nenhum dos dois.
      expect((await pedidos(lojaOutraConta, 'GET', `/${a.id}`, undefined, donoOutro)).status).toBe(404)
    })

    it('a comanda de cada loja mostra o pagamento e o troco do proprio pedido', async () => {
      const dinheiro = await criar(L1, { forma_pagamento: 'dinheiro', troco_para_centavos: 10000 })
      const pix = await criar(L2, { forma_pagamento: 'pix' })
      const c1 = await pedidos(L1.id, 'GET', `/${dinheiro.id}/impressao?formato=texto&largura=48`)
      expect(c1.corpo.conteudo).toContain('Pagamento: Dinheiro')
      expect(c1.corpo.conteudo).toMatch(/Troco\s+R\$\s?35,00/) // 100,00 - 65,00
      const c2 = await pedidos(L2.id, 'GET', `/${pix.id}/impressao?formato=texto&largura=48`)
      expect(c2.corpo.conteudo).toContain('Pagamento: Pix')
      expect(c2.corpo.conteudo).not.toContain('Troco')
      // No kanban o cartao leva a forma e o troco para o motoboy.
      const k = await pedidos(L1.id, 'GET', '/?coluna=novo&limite=50')
      const card = k.corpo.colunas.novo.itens.find((i: { id: string }) => i.id === dinheiro.id)
      expect(card).toMatchObject({ forma_pagamento: 'dinheiro', troco_para_centavos: 10000 })
    })

    it('pedido errado: troco para menos que o total, troco fora do dinheiro e fiado com forma sao barrados', async () => {
      const menos = await pedidos(L1.id, 'POST', '/', corpo(L1, { forma_pagamento: 'dinheiro', troco_para_centavos: 2000 }))
      expect(menos.status).toBe(422)
      expect(menos.corpo.error.code).toBe('troco_menor_que_total')
      expect(menos.corpo.error.message).toMatch(/maior ou igual ao total/)
      // Troco exatamente igual ao total vale ("sem troco").
      const igual = await pedidos(L1.id, 'POST', '/', corpo(L1, { forma_pagamento: 'dinheiro', troco_para_centavos: 6500 }))
      expect(igual.status).toBe(201)
      const cartao = await pedidos(L2.id, 'POST', '/', corpo(L2, { forma_pagamento: 'credito', troco_para_centavos: 10000 }))
      expect(cartao.status).toBe(422)
      expect(cartao.corpo.error.code).toBe('troco_so_dinheiro')
      const fiado = await pedidos(L2.id, 'POST', '/', corpo(L2, { fiado: true, forma_pagamento: 'pix' }))
      expect(fiado.status).toBe(422)
      expect(fiado.corpo.error.code).toBe('fiado_sem_forma')
    })

    it('item de uma loja nao entra no pedido da outra, mesmo na mesma conta', async () => {
      const r = await pedidos(L2.id, 'POST', '/', corpo(L2, { itens: [{ item_id: L1.item, quantidade: 1 }] }))
      expect(r.status).toBeGreaterThanOrEqual(400)
      expect(r.status).toBeLessThan(500)
      const c = await pedidos(L2.id, 'POST', '/', corpo(L2, { cliente_id: L1.cliente, endereco_id: L1.endereco }))
      expect(c.status).toBe(404)
    })
  })

  describe('Kenji: fila unica da loja com WhatsApp e iFood juntos', () => {
    it('a coluna Novo mostra balcao, WhatsApp, iFood e outra plataforma da loja, e nada da outra loja', async () => {
      const maoId = (await criar(L1)).id
      const zapId = await inserirDeCanal(L1, `${L1.sigla}-ZAP-1`, 'whatsapp')
      const ifoodId = await inserirDeCanal(L1, `${L1.sigla}-IFD-1`, 'ifood')
      const outroId = await inserirDeCanal(L1, `${L1.sigla}-OUT-1`, 'outro')
      const daLoja2 = await inserirDeCanal(L2, `${L2.sigla}-IFD-1`, 'ifood')

      const k = await pedidos(L1.id, 'GET', '/?coluna=novo&limite=100')
      const itens = k.corpo.colunas.novo.itens as Array<{ id: string; origem: string }>
      const porId = new Map(itens.map((i) => [i.id, i.origem]))
      expect(porId.get(maoId)).toBe('manual')
      expect(porId.get(zapId)).toBe('whatsapp')
      expect(porId.get(ifoodId)).toBe('ifood')
      expect(porId.get(outroId)).toBe('outro')
      expect(porId.has(daLoja2)).toBe(false)

      const soIfood = await pedidos(L1.id, 'GET', '/?coluna=novo&origem=ifood&limite=100')
      expect(soIfood.corpo.colunas.novo.itens.map((i: { id: string }) => i.id)).toEqual([ifoodId])
      const soZap = await pedidos(L1.id, 'GET', '/?coluna=novo&origem=whatsapp&limite=100')
      expect(soZap.corpo.colunas.novo.itens.map((i: { id: string }) => i.id)).toEqual([zapId])
    })

    it('os pedidos de qualquer canal seguem a mesma esteira e o Mover livre vale para todos', async () => {
      const ifoodId = await inserirDeCanal(L1, `${L1.sigla}-IFD-2`, 'ifood')
      const zapId = await inserirDeCanal(L1, `${L1.sigla}-ZAP-2`, 'whatsapp')
      for (const id of [ifoodId, zapId]) {
        for (const para of ['em_preparo', 'pronto', 'entregue', 'pronto', 'novo']) {
          const r = await pedidos(L1.id, 'POST', `/${id}/status`, { para, confirmar_voltar_entregue: true, ...(para === 'entregue' ? { forma_pagamento: 'dinheiro' } : {}) })
          expect(r.status, `${para}: ${JSON.stringify(r.corpo)}`).toBe(200)
          expect(r.corpo.status).toBe(para)
        }
      }
      // Retirada de plataforma nao tem saida para entrega.
      const r = await pedidos(L1.id, 'POST', `/${ifoodId}/status`, { para: 'saiu_entrega' })
      expect(r.status).toBe(409)
    })

    it('a outra loja nao move pedido de iFood da primeira (404)', async () => {
      const ifoodId = await inserirDeCanal(L1, `${L1.sigla}-IFD-3`, 'ifood')
      const r = await pedidos(L2.id, 'POST', `/${ifoodId}/status`, { para: 'em_preparo' })
      expect(r.status).toBe(404)
    })
  })

  describe('Kenji e Patricia: cancelar o pedido e devolver o que ja foi pago', () => {
    it('cancelar e marcar como problema: exige motivo, sai de Novo e aparece em Problema com o motivo', async () => {
      const p = await criar(L1, { forma_pagamento: 'dinheiro' })
      const sem = await pedidos(L1.id, 'POST', `/${p.id}/status`, { para: 'problema' })
      expect(sem.status).toBe(422)
      expect(sem.corpo.error.code).toBe('motivo_obrigatorio')
      const ok = await pedidos(L1.id, 'POST', `/${p.id}/status`, { para: 'problema', motivo: 'Cliente cancelou pelo telefone' })
      expect(ok.status).toBe(200)
      expect(ok.corpo.status).toBe('problema')
      const k = await pedidos(L1.id, 'GET', '/?limite=100')
      expect(k.corpo.colunas.novo.itens.some((i: { id: string }) => i.id === p.id)).toBe(false)
      const col = k.corpo.colunas.problema.itens.find((i: { id: string }) => i.id === p.id)
      expect(col).toBeDefined()
      expect(col.problema_motivo).toBe('Cliente cancelou pelo telefone')
    })

    it('Cancelar exige motivo e o pedido mostra o tipo, quem cancelou e quando; problema comum também mostra o autor', async () => {
      await poolSuper.query('update auth.users set email = $2 where id = $1', [dono, 'gerente.teste@exemplo.com'])
      const p = await criar(L1, { forma_pagamento: 'dinheiro' })
      const sem = await pedidos(L1.id, 'POST', `/${p.id}/status`, { para: 'cancelado' })
      expect(sem.status).toBe(422)
      expect(sem.corpo.error.message).toBe('Informe o motivo do cancelamento')
      const ok = await pedidos(L1.id, 'POST', `/${p.id}/status`, { para: 'cancelado', motivo: 'Cliente desistiu' })
      expect(ok.status).toBe(200)
      expect(ok.corpo.status).toBe('cancelado')
      expect(ok.corpo.problema_por).toBe('gerente.teste@exemplo.com')
      expect(ok.corpo.problema_em).toEqual(expect.any(String))
      const k = await pedidos(L1.id, 'GET', '/?limite=100')
      expect(k.corpo.colunas.problema.itens.some((i: { id: string }) => i.id === p.id)).toBe(false)
      const card = k.corpo.colunas.cancelado.itens.find((i: { id: string }) => i.id === p.id)
      expect(card.status).toBe('cancelado')
      expect(card.problema_em).toEqual(expect.any(String))

      const q = await criar(L1, { forma_pagamento: 'dinheiro' })
      const prob = await pedidos(L1.id, 'POST', `/${q.id}/status`, { para: 'problema', motivo: 'Endereço errado' })
      expect(prob.corpo.status).toBe('problema')
      expect(prob.corpo.problema_por).toBe('gerente.teste@exemplo.com')
      const det = await pedidos(L1.id, 'GET', `/${q.id}`)
      expect(det.corpo.problema_por).toBe('gerente.teste@exemplo.com')
    })

    it('pedido pago por Pix e cancelado: o caixa tira da venda e mostra o valor que precisa voltar', async () => {
      const aberto = await caixa(L1.id, 'POST', '/abrir', { saldo_inicial_centavos: 0 })
      expect(aberto.status, JSON.stringify(aberto.corpo)).toBeLessThan(300)
      const caixaId = aberto.corpo.id as string

      const dinheiro = await criar(L1, { forma_pagamento: 'dinheiro' }) // 65,00, entregue: conta
      const pago = await criar(L1, { forma_pagamento: 'pix' }) // 65,00, pago por Pix e cancelado
      for (const id of [dinheiro.id, pago.id]) {
        await poolSuper.query(
          "update public.pedidos set motoboy_id = null, entrega_por_aplicativo = true where id = $1", [id],
        )
        for (const para of ['em_preparo', 'pronto', 'saiu_entrega', 'entregue']) {
          const r = await pedidos(L1.id, 'POST', `/${id}/status`, { para, ...(para === 'entregue' && id === dinheiro.id ? { forma_pagamento: 'dinheiro' } : {}) })
          expect(r.status, `${para}: ${JSON.stringify(r.corpo)}`).toBe(200)
        }
      }
      // O Pix confirmado pelo banco fica em `pagamentos` (aqui simulado: o banco real so a producao prova).
      await poolSuper.query(
        `insert into public.pagamentos (loja_id, pedido_id, status, valor_centavos, pago_em) values ($1, $2, 'pago', 6500, now())`,
        [L1.id, pago.id],
      )
      const antes = (await caixa(L1.id, 'GET', `/${caixaId}/relatorio`)).corpo
      expect(antes.total_recebido_centavos).toBe(13000)

      // Reclamacao depois da entrega: o pedido vira problema, o dinheiro sai da venda e o valor pago vai a devolver.
      const cancel = await pedidos(L1.id, 'POST', `/${pago.id}/status`, { para: 'problema', motivo: 'Pedido veio errado, devolver o Pix' })
      expect(cancel.status).toBe(200)
      const depois = (await caixa(L1.id, 'GET', `/${caixaId}/relatorio`)).corpo
      expect(depois.total_recebido_centavos).toBe(6500)
      // O caixa novo já traz o que entrou com ele fechado (pedidos problema dos testes anteriores da loja):
      // compara pela diferença contra o relatório de antes, não por valor absoluto.
      const p0 = antes.pedidos_com_problema
      expect(depois.pedidos_com_problema).toEqual({
        qtd: p0.qtd + 1, total_centavos: p0.total_centavos + 6500,
        pago_online_centavos: p0.pago_online_centavos + 6500, sinal_pago_centavos: p0.sinal_pago_centavos,
      })

      // Retomar (decisao do dono: o pedido estava certo) devolve a venda ao caixa e some do "a devolver".
      const volta = await pedidos(L1.id, 'POST', `/${pago.id}/status`, { para: 'entregue' })
      expect(volta.status).toBe(200)
      const final = (await caixa(L1.id, 'GET', `/${caixaId}/relatorio`)).corpo
      expect(final.total_recebido_centavos).toBe(13000)
      expect(final.pedidos_com_problema.qtd).toBe(p0.qtd)
      await caixa(L1.id, 'POST', `/${caixaId}/fechar`, { saldo_informado_centavos: 6500 })
    })

    it('encomenda cancelada com sinal ja pago: o sinal aparece a devolver e a devolucao e manual', async () => {
      const aberto = await caixa(L2.id, 'POST', '/abrir', { saldo_inicial_centavos: 0 })
      const caixaId = aberto.corpo.id as string
      const enc = await criar(L2, { forma_pagamento: 'pix' })
      const sinal = await pedidos(L2.id, 'POST', `/${enc.id}/sinal`, { sinal_centavos: 3000 })
      expect(sinal.status, JSON.stringify(sinal.corpo)).toBe(200)
      const cancel = await pedidos(L2.id, 'POST', `/${enc.id}/status`, { para: 'problema', motivo: 'Cliente desistiu da encomenda' })
      expect(cancel.status).toBe(200)
      const rel = (await caixa(L2.id, 'GET', `/${caixaId}/relatorio`)).corpo
      expect(rel.pedidos_com_problema).toMatchObject({ qtd: 1, sinal_pago_centavos: 3000 })
      // O sistema nunca apaga o pedido (sem DELETE): ele muda de estado e o historico fica.
      expect((await pedidos(L2.id, 'GET', `/${enc.id}`)).status).toBe(200)
      await caixa(L2.id, 'POST', `/${caixaId}/fechar`, { saldo_informado_centavos: 0 })
    })

    it('pedido entregue e depois cancelado pode ser retomado sem a confirmacao de desfazer entrega', async () => {
      const p = await criar(L1, { forma_pagamento: 'dinheiro' })
      await poolSuper.query('update public.pedidos set entrega_por_aplicativo = true where id = $1', [p.id])
      for (const para of ['em_preparo', 'pronto', 'saiu_entrega', 'entregue']) {
        expect((await pedidos(L1.id, 'POST', `/${p.id}/status`, { para, ...(para === 'entregue' ? { forma_pagamento: 'dinheiro' } : {}) })).status).toBe(200)
      }
      const r = await pedidos(L1.id, 'POST', `/${p.id}/status`, { para: 'problema', motivo: 'Cliente reclamou' })
      expect(r.status).toBe(200)
      // Voltar de problema para uma etapa do fluxo nao pede a confirmacao de "desfazer entrega".
      const retomar = await pedidos(L1.id, 'POST', `/${p.id}/status`, { para: 'entregue', forma_pagamento: 'dinheiro' })
      expect(retomar.status).toBe(200)
    })

    it('outra loja nao cancela o pedido (404) e o atendente de outra conta nao enxerga o problema', async () => {
      const p = await criar(L1)
      const r = await pedidos(L2.id, 'POST', `/${p.id}/status`, { para: 'problema', motivo: 'x' })
      expect(r.status).toBe(404)
      const alheio = await pedidos(lojaOutraConta, 'POST', `/${p.id}/status`, { para: 'problema', motivo: 'x' }, donoOutro)
      expect(alheio.status).toBe(404)
    })
  })
})
