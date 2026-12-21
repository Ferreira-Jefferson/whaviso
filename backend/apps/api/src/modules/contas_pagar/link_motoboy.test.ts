// Link só de leitura do motoboy: criar, listar, revogar (dono) e abrir sem login (motoboy). Cobre token
// errado, expirado e revogado, o isolamento entre motoboys e lojas, o hash no banco e a LGPD (a página
// pública traz bairro e hora, nunca telefone nem endereço completo).
import { createHash, randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolSuper } from '../../../test/db'
import {
  chamar, encerrar, montarMundo, online, semearMotoboy, semearPedidoEntregue, semearZona, type Mundo,
} from './test/apoio'
import { semanaDe } from './link_motoboy'

const d = online ? describe : describe.skip
if (!online) console.warn('[contas_pagar/link_motoboy] banco inacessivel: integracao PULADA.')

d('link só de leitura do motoboy', () => {
  let m: Mundo
  let zona = ''
  let diego = ''
  let outro = ''
  let diegoB = ''

  const publico = async (token: string) => {
    const r = await m.app.inject({ method: 'GET', url: `/v1/contas-pagar/motoboy-publico/${token}` })
    return { status: r.statusCode, corpo: r.json() as any, body: r.body, headers: r.headers } // eslint-disable-line @typescript-eslint/no-explicit-any
  }
  const criar = async (motoboy: string, dias = 7, loja = m.A.loja, user = m.dono) => {
    const r = await chamar(m, user, loja, 'POST', '/motoboy-links', { motoboy_id: motoboy, validade_dias: dias })
    expect(r.status, r.body).toBe(201)
    return r.corpo as { id: string; token: string; estado: string; expira_em: string }
  }

  beforeAll(async () => {
    m = await montarMundo()
    zona = await semearZona(m.A.loja, 700)
    diego = await semearMotoboy(m.A.loja, 'Diego', { regime: 'por_entrega' })
    outro = await semearMotoboy(m.A.loja, 'Outro Motoboy', { regime: 'por_entrega' })
    diegoB = await semearMotoboy(m.B.loja, 'Diego da B', { regime: 'por_entrega' })
    const agora = new Date().toISOString()
    // Pedido com cliente, telefone e endereço completo: nada disso pode sair na página pública.
    const cliente = (await poolSuper.query<{ id: string }>(
      `insert into public.clientes (loja_id, telefone_hash, nome) values ($1, $2, 'Cliente Secreto') returning id`,
      [m.A.loja, createHash('sha256').update(randomUUID()).digest('hex')])).rows[0]!.id
    const end = (await poolSuper.query<{ id: string }>(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro, cidade, referencia)
       values ($1, $2, 'Rua Reservada', '4321', 'Centro', 'Sampa', 'Portão azul') returning id`, [m.A.loja, cliente])).rows[0]!.id
    const p1 = await semearPedidoEntregue(m.A.loja, { motoboyId: diego, zonaId: zona, entregueEmUtc: agora })
    await poolSuper.query('update public.pedidos set cliente_id = $2, endereco_id = $3 where id = $1', [p1, cliente, end])
    await semearPedidoEntregue(m.A.loja, { motoboyId: diego, zonaId: zona, entregueEmUtc: agora })
    await semearPedidoEntregue(m.A.loja, { motoboyId: outro, zonaId: zona, entregueEmUtc: agora })
    await semearPedidoEntregue(m.B.loja, { motoboyId: diegoB, zonaId: null, entregueEmUtc: agora })
  })
  afterAll(async () => { if (m) await encerrar(m) })

  it('a semana vai de segunda a domingo', () => {
    expect(semanaDe('2026-12-16')).toEqual({ de: '2026-12-14', ate: '2026-12-20' }) // quarta
    expect(semanaDe('2026-12-14')).toEqual({ de: '2026-12-14', ate: '2026-12-20' }) // segunda
    expect(semanaDe('2026-12-20')).toEqual({ de: '2026-12-14', ate: '2026-12-20' }) // domingo
  })

  it('o dono gera o link, o banco guarda só o hash e a página abre sem login', async () => {
    const link = await criar(diego)
    expect(link.estado).toBe('ativo')
    expect(link.token.length).toBeGreaterThanOrEqual(40)
    const linhas = (await poolSuper.query<{ token_hash: string }>(
      'select token_hash from public.motoboy_links where id = $1', [link.id])).rows
    expect(linhas[0]!.token_hash).toBe(createHash('sha256').update(link.token).digest('hex'))
    expect(linhas[0]!.token_hash).not.toContain(link.token)

    const r = await publico(link.token)
    expect(r.status, r.body).toBe(200)
    expect(r.headers['cache-control']).toContain('no-store')
    expect(r.corpo.motoboy_nome).toBe('Diego')
    expect(r.corpo.entregas).toHaveLength(2)
    expect(r.corpo.acerto).toMatchObject({
      qtd_entregas: 2, entregas_centavos: 1400, total_centavos: 1400, a_pagar_centavos: 1400, pago: false,
    })
    const comEndereco = r.corpo.entregas.find((e: { bairro: string | null }) => e.bairro === 'Centro')
    expect(comEndereco).toMatchObject({ bairro: 'Centro', valor_centavos: 700, conta: true })
    expect(comEndereco.hora).toMatch(/^\d{2}:\d{2}$/)
  })

  it('LGPD: a página pública não traz telefone, nome do cliente nem endereço completo', async () => {
    const link = await criar(diego)
    const r = await publico(link.token)
    for (const proibido of ['Rua Reservada', '4321', 'Portão azul', 'Cliente Secreto', 'telefone', 'logradouro', 'Sampa']) {
      expect(r.body, `a página pública vazou "${proibido}"`).not.toContain(proibido)
    }
  })

  it('corrida em andamento mostra endereço, referência e troco; depois da entrega some (diego-r8v-36)', async () => {
    const ze = await semearMotoboy(m.A.loja, 'Zé da Corrida', { regime: 'por_entrega' })
    const cliente = (await poolSuper.query<{ id: string }>(
      `insert into public.clientes (loja_id, telefone_hash, nome) values ($1, $2, 'Cliente da Corrida') returning id`,
      [m.A.loja, createHash('sha256').update(randomUUID()).digest('hex')])).rows[0]!.id
    const end = (await poolSuper.query<{ id: string }>(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, complemento, bairro, referencia)
       values ($1, $2, 'Rua da Corrida', '77', 'apto 3', 'Jardim', 'Casa verde') returning id`, [m.A.loja, cliente])).rows[0]!.id
    const ped = (await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, cliente_id, endereco_id, zona_id, motoboy_id, codigo, status, modalidade,
                                   subtotal_centavos, taxa_entrega_centavos, total_centavos, forma_pagamento, troco_para_centavos)
       values ($1,$2,$3,$4,$5,'CORR-1','saiu_entrega','entrega',3000,500,3500,'dinheiro',10000) returning id`,
      [m.A.loja, cliente, end, zona, ze])).rows[0]!.id
    const link = await criar(ze)

    const durante = await publico(link.token)
    expect(durante.status, durante.body).toBe(200)
    expect(durante.corpo.em_andamento).toEqual([{
      codigo: 'CORR-1', bairro: 'Jardim', endereco: 'Rua da Corrida 77, apto 3', referencia: 'Casa verde',
      forma_pagamento: 'dinheiro', total_centavos: 3500, troco_para_centavos: 10000,
      troco_centavos: 6500, situacao_pagamento: 'a_receber', falta_receber_centavos: 3500, dinheiro_com_motoboy_centavos: 3500, troco_insuficiente: false, valor_centavos: 700, problema: false, fiado: false,
    }])

    // A loja marca o pedido como fiado depois de despachar: o link deixa de mandar cobrar (diego-r13-001).
    await poolSuper.query('update public.pedidos set fiado_em = now() where id = $1', [ped])
    const fiado = await publico(link.token)
    expect(fiado.corpo.em_andamento).toEqual([expect.objectContaining({
      codigo: 'CORR-1', forma_pagamento: 'dinheiro', fiado: true, troco_para_centavos: null, troco_centavos: null, situacao_pagamento: 'fiado', falta_receber_centavos: 3500, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false,
    })])
    await poolSuper.query('update public.pedidos set fiado_em = null where id = $1', [ped])
    // Telefone e nome do cliente continuam fora da página.
    expect(durante.body).not.toContain('Cliente da Corrida')

    await poolSuper.query("update public.pedidos set status = 'entregue', entregue_em = now() where id = $1", [ped])
    const depois = await publico(link.token)
    expect(depois.corpo.em_andamento).toEqual([])
    for (const some of ['Rua da Corrida', 'Casa verde', 'apto 3']) {
      expect(depois.body, `depois da entrega a página ainda mostra "${some}"`).not.toContain(some)
    }
  })

  it('pedido com problema na corrida em andamento continua visível, marcado; o cancelado some (diego-r12-004)', async () => {
    const mb = await semearMotoboy(m.A.loja, 'Zé do Problema', { regime: 'por_entrega' })
    const corrida = (await poolSuper.query<{ id: string }>(
      `insert into public.corridas (loja_id, motoboy_id, status, despachada_em) values ($1,$2,'despachada', now()) returning id`,
      [m.A.loja, mb])).rows[0]!.id
    const novo = async (codigo: string) => (await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, zona_id, motoboy_id, corrida_id, codigo, status, modalidade,
                                   subtotal_centavos, taxa_entrega_centavos, total_centavos, forma_pagamento)
       values ($1,$2,$3,$4,$5,'saiu_entrega','entrega',3000,0,3000,'dinheiro') returning id`,
      [m.A.loja, zona, mb, corrida, codigo])).rows[0]!.id
    const comProblema = await novo('PROB-1')
    const cancelado = await novo('CANC-1')
    await poolSuper.query("update public.pedidos set status = 'problema', problema_motivo = 'ninguém atendeu' where id = $1", [comProblema])
    await poolSuper.query("update public.pedidos set status = 'cancelado', problema_motivo = 'cliente desistiu' where id = $1", [cancelado])
    const link = await criar(mb)
    const r = await publico(link.token)
    expect(r.status, r.body).toBe(200)
    expect(r.corpo.em_andamento.map((x: { codigo: string; problema: boolean }) => [x.codigo, x.problema])).toEqual([['PROB-1', true]])
  })

  it('o link de um motoboy não mostra as entregas de outro (nem de outra loja)', async () => {
    const link = await criar(outro)
    const r = await publico(link.token)
    expect(r.corpo.motoboy_nome).toBe('Outro Motoboy')
    expect(r.corpo.entregas).toHaveLength(1)
    expect(r.corpo.acerto.total_centavos).toBe(700)
    const lojaB = await criar(diegoB, 7, m.B.loja, m.donoB)
    const rb = await publico(lojaB.token)
    expect(rb.corpo.motoboy_nome).toBe('Diego da B')
    expect(rb.corpo.entregas).toHaveLength(1)
  })

  it('token errado, expirado e revogado dão a mesma resposta 404', async () => {
    const errado = await publico('x'.repeat(43))
    expect(errado.status).toBe(404)
    expect(errado.corpo.error.code).toBe('link_invalido')

    const curto = await publico('abc')
    expect(curto.status).toBe(400) // não é nem um token: o formato é barrado

    const expirado = await criar(diego)
    await poolSuper.query("update public.motoboy_links set expira_em = now() - interval '1 minute' where id = $1", [expirado.id])
    const re = await publico(expirado.token)
    expect(re.status).toBe(404)
    expect(re.corpo).toEqual(errado.corpo)

    const revogado = await criar(diego)
    const rev = await chamar(m, m.dono, m.A.loja, 'POST', `/motoboy-links/${revogado.id}/revogar`)
    expect(rev.status, rev.body).toBe(200)
    expect(rev.corpo.estado).toBe('revogado')
    const rr = await publico(revogado.token)
    expect(rr.status).toBe(404)
    expect(rr.corpo).toEqual(errado.corpo)
  })

  it('lista os links do motoboy com o estado e sem o token', async () => {
    const l = await chamar(m, m.dono, m.A.loja, 'GET', `/motoboy-links?motoboy_id=${diego}`)
    expect(l.status, l.body).toBe(200)
    const estados = l.corpo.itens.map((i: { estado: string }) => i.estado)
    expect(estados).toEqual(expect.arrayContaining(['ativo', 'expirado', 'revogado']))
    expect(l.body).not.toContain('"token"')
  })

  it('o acerto mostra o que já foi pago e zera o a pagar', async () => {
    const mp = await semearMotoboy(m.A.loja, 'Pago', { regime: 'por_entrega' })
    await semearPedidoEntregue(m.A.loja, { motoboyId: mp, zonaId: zona, entregueEmUtc: new Date().toISOString() })
    const link = await criar(mp)
    const antes = await publico(link.token)
    expect(antes.corpo.acerto).toMatchObject({ total_centavos: 700, a_pagar_centavos: 700, pago: false })
    const { de, ate } = antes.corpo
    const pagar = await chamar(m, m.dono, m.A.loja, 'POST', '/acertos/pagar', { motoboy_id: mp, de, ate, total_centavos: 700 })
    expect(pagar.status, pagar.body).toBe(200)
    const depois = await publico(link.token)
    expect(depois.corpo.acerto).toMatchObject({ pago: true, a_pagar_centavos: 0 })
    expect(depois.corpo.acerto.pagamentos).toHaveLength(1)
    expect(depois.corpo.acerto.pagamentos[0].total_pago_centavos).toBe(700)
  })

  it('só quem gere contas a pagar cria link; motoboy de outra loja dá 404; revogar link alheio dá 404', async () => {
    const atendente = await chamar(m, m.atendente, m.A.loja, 'POST', '/motoboy-links', { motoboy_id: diego })
    expect(atendente.status).toBe(403)
    const alheio = await chamar(m, m.dono, m.A.loja, 'POST', '/motoboy-links', { motoboy_id: diegoB })
    expect(alheio.status).toBe(404)
    const delaB = await criar(diegoB, 7, m.B.loja, m.donoB)
    const revoga = await chamar(m, m.dono, m.A.loja, 'POST', `/motoboy-links/${delaB.id}/revogar`)
    expect(revoga.status).toBe(404)
    // O link da loja B segue valendo.
    expect((await publico(delaB.token)).status).toBe(200)
    const semAuth = await m.app.inject({ method: 'POST', url: '/v1/contas-pagar/motoboy-links', payload: { motoboy_id: diego } })
    expect(semAuth.statusCode).toBe(401)
  })

  it('a página pública tem limite de taxa por IP (chute de token leva 429)', async () => {
    const codigos = new Set<number>()
    for (let i = 0; i < 40; i++) codigos.add((await publico('y'.repeat(43))).status)
    expect(codigos.has(429)).toBe(true)
  })

  it('o prazo é de 1 a 30 dias', async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/motoboy-links', { motoboy_id: diego, validade_dias: 31 })
    expect(r.status).toBe(400)
  })
})
