// Avisos de status do pedido (cliente) e corrida (motoboy) na outbox `envios`. O trigger de pedidos
// enfileira em QUALQUER caminho que mude o status; aqui o status muda por UPDATE direto, como a api faz.
// Roda no Postgres de teste; se offline, pula.
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { bancoAcessivel, criarConta, criarLoja, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper } from '../../../test/db'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/avisos_status] banco inacessivel: integracao PULADA.')

const hash = () => (randomUUID() + randomUUID()).replace(/-/g, '').slice(0, 64)

interface Envio {
  status: string
  template_chave: string | null
  payload: { tipo: string; texto?: string; template?: string; variaveis?: Record<string, string> }
  cliente_id: string | null
  motoboy_id: string | null
  conversa_id: string | null
  dedupe_chave: string
}

d('avisos de status do pedido na outbox envios', () => {
  const cen = novoCenario()
  let loja = '', numero = '', cliente = '', zona = '', endereco = ''

  async function um<T>(sql: string, p: unknown[]): Promise<T> {
    return (await poolSuper.query(sql, p)).rows[0] as T
  }

  // Cada conversa tem o seu cliente (só pode haver uma conversa aberta por cliente).
  const clienteDaConversa = new Map<string, string>()
  async function conversa(ultimaEntrada: Date | null): Promise<string> {
    const cli = (await um<{ id: string }>(
      "insert into public.clientes (loja_id, telefone_hash, nome) values ($1,$2,'Cida') returning id", [loja, hash()],
    )).id
    const id = (await um<{ id: string }>(
      `insert into public.conversas (loja_id, numero_whatsapp_id, cliente_id, status, ultima_entrada_em)
       values ($1,$2,$3,'ia',$4) returning id`,
      [loja, numero, cli, ultimaEntrada],
    )).id
    clienteDaConversa.set(id, cli)
    return id
  }

  async function pedido(o: {
    status?: string; modalidade?: string; conversa?: string | null; motoboy?: string | null
    pagamento?: string | null; troco?: number | null; semNumero?: boolean; corrida?: string | null; ordem?: number | null
  } = {}): Promise<string> {
    return (await um<{ id: string }>(
      `insert into public.pedidos (loja_id, cliente_id, conversa_id, numero_whatsapp_id, codigo, status, modalidade,
                                   subtotal_centavos, taxa_entrega_centavos, total_centavos, zona_id, endereco_id,
                                   motoboy_id, forma_pagamento, troco_para_centavos, corrida_id, ordem_parada)
       values ($1,$2,$3,$4,$5,$6::status_pedido,$7::modalidade_pedido,3000,500,3500,$8,$9,$10,$11,$12,$13,$14) returning id`,
      [loja, (o.conversa && clienteDaConversa.get(o.conversa)) || cliente, o.conversa ?? null, o.semNumero ? null : numero, `A${randomUUID().slice(0, 6)}`,
        o.status ?? 'novo', o.modalidade ?? 'entrega', zona, endereco, o.motoboy ?? null,
        o.pagamento ?? null, o.troco ?? null, o.corrida ?? null, o.ordem ?? null],
    )).id
  }

  async function mudar(id: string, status: string): Promise<void> {
    await poolApi.query('update public.pedidos set status = $2::status_pedido where id = $1', [id, status])
  }

  async function envios(pedidoId: string): Promise<Envio[]> {
    return (await poolSuper.query(
      `select status, template_chave, payload, cliente_id, motoboy_id, conversa_id, dedupe_chave
         from public.envios where pedido_id = $1 order by criado_em, dedupe_chave`,
      [pedidoId],
    )).rows as Envio[]
  }

  const alvo = (l: Envio) => l.dedupe_chave.split(':')[2]

  async function motoboy(comTelefone: boolean): Promise<string> {
    const cargo = (await um<{ id: string }>("select id from public.cargos where chave = 'motoboy' and loja_id is null", [])).id
    const pessoa = (await um<{ id: string }>(
      'insert into public.pessoas (loja_id, nome, cargo_id, telefone_cifrado) values ($1,$2,$3,$4) returning id',
      [loja, 'Diego', cargo, comTelefone ? Buffer.from('cifrado-de-teste') : null],
    )).id
    return (await um<{ id: string }>(
      'insert into public.motoboys (loja_id, nome, pessoa_id) values ($1,$2,$3) returning id', [loja, 'Diego', pessoa],
    )).id
  }

  async function ativarTemplate(chave: string, ativo: boolean): Promise<void> {
    await poolSuper.query(
      "update public.templates set ativo = $2, status_meta = case when $2 then 'aprovado' else 'pendente' end::status_meta_template where chave = $1 and loja_id is null",
      [chave, ativo],
    )
  }

  beforeAll(async () => {
    const dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    numero = (await um<{ id: string }>(
      `insert into public.numeros_whatsapp (loja_id, phone_number_id, waba_id, status) values ($1,$2,'w','conectado') returning id`,
      [loja, 'pn' + randomUUID().slice(0, 10)],
    )).id
    cliente = (await um<{ id: string }>(
      "insert into public.clientes (loja_id, telefone_hash, nome) values ($1,$2,'Cida') returning id", [loja, hash()],
    )).id
    zona = (await um<{ id: string }>(
      `insert into public.zonas_entrega (loja_id, nome, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1,'Centro','Centro',500,800) returning id`, [loja],
    )).id
    endereco = (await um<{ id: string }>(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro, referencia)
       values ($1,$2,'Rua das Flores','12','Centro','Portão azul') returning id`, [loja, cliente],
    )).id
  })

  afterAll(async () => {
    await poolSuper.query('delete from public.envios where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('dentro da janela de 24h: cada status do fluxo enfileira texto livre para o cliente', async () => {
    const conv = await conversa(new Date())
    const id = await pedido({ conversa: conv })
    for (const s of ['em_preparo', 'pronto', 'saiu_entrega', 'entregue']) await mudar(id, s)
    const linhas = await envios(id)
    // Entrega: pronto não avisa (o próximo aviso é o "saiu para entrega").
    expect(linhas.map(alvo).sort()).toEqual(['em_preparo', 'entregue', 'saiu_entrega'])
    for (const l of linhas) {
      expect(l.status).toBe('agendado')
      expect(l.template_chave).toBeNull()
      expect(l.payload.tipo).toBe('texto')
      expect(l.cliente_id).toBe(clienteDaConversa.get(conv))
      expect(l.conversa_id).toBe(conv)
    }
    const preparo = linhas.find((l) => alvo(l) === 'em_preparo')!
    expect(preparo.payload.texto).toMatch(/em preparo/)
    expect(preparo.payload.texto).not.toContain('{{')
  })

  it('retirada pronta avisa o cliente; voltar e repetir o status não duplica o aviso', async () => {
    const conv = await conversa(new Date())
    const id = await pedido({ conversa: conv, modalidade: 'retirada' })
    await mudar(id, 'em_preparo')
    await mudar(id, 'pronto')
    await mudar(id, 'em_preparo')
    await mudar(id, 'pronto')
    const linhas = await envios(id)
    expect(linhas.map(alvo).sort()).toEqual(['em_preparo', 'pronto'])
    expect(linhas.find((l) => alvo(l) === 'pronto')!.payload.texto).toMatch(/retirada/)
  })

  it('fora da janela: sem template ativo não enfileira; com template ativo sai como template', async () => {
    const velha = await conversa(new Date(Date.now() - 30 * 3600_000))
    await ativarTemplate('pedido.em_preparo', false)
    const id = await pedido({ conversa: velha })
    await mudar(id, 'em_preparo')
    expect(await envios(id)).toHaveLength(0)

    await ativarTemplate('pedido.em_preparo', true)
    const id2 = await pedido({ conversa: velha })
    await mudar(id2, 'em_preparo')
    const [l] = await envios(id2)
    expect(l!.template_chave).toBe('pedido.em_preparo')
    expect(l!.payload.tipo).toBe('template')
    expect(l!.payload.variaveis).toEqual({ pedido_codigo: expect.any(String) })
    await ativarTemplate('pedido.em_preparo', false)
  })

  it('pedido sem número do WhatsApp (balcão) não enfileira aviso ao cliente', async () => {
    const id = await pedido({ semNumero: true })
    await mudar(id, 'em_preparo')
    expect(await envios(id)).toHaveLength(0)
  })

  it('problema avisa o cliente dentro da janela', async () => {
    const conv = await conversa(new Date())
    const id = await pedido({ conversa: conv })
    await poolApi.query("update public.pedidos set status = 'problema', problema_motivo = 'falta de insumo' where id = $1", [id])
    const [l] = await envios(id)
    expect(alvo(l!)).toBe('problema')
    expect(l!.payload.texto).toMatch(/imprevisto/)
  })

  it('saiu para entrega com motoboy com telefone: enfileira a corrida com endereço, referência e troco', async () => {
    const mb = await motoboy(true)
    const id = await pedido({ status: 'pronto', motoboy: mb, pagamento: 'dinheiro', troco: 10000 })
    await mudar(id, 'saiu_entrega')
    const corrida = (await envios(id)).find((l) => l.motoboy_id === mb)!
    expect(corrida.cliente_id).toBeNull()
    expect(corrida.status).toBe('agendado')
    expect(corrida.template_chave).toBe('corrida.motoboy')
    expect(corrida.payload.variaveis).toMatchObject({
      endereco: 'Rua das Flores 12, Centro',
      referencia: 'Portão azul',
      pagamento: 'Dinheiro, cobrar R$ 35,00, troco para R$ 100,00 (devolver R$ 65,00)',
      valor_motoboy: 'R$ 8,00',
    })
    // O telefone nunca vai na linha da outbox.
    expect(JSON.stringify(corrida)).not.toContain('cifrado-de-teste')
  })

  // cida-r18-001: o geocodificador às vezes grava o bairro dentro do logradouro.
  async function enderecoDaCorrida(logradouro: string, bairro: string): Promise<string> {
    const end = (await um<{ id: string }>(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro)
       values ($1,$2,$3,'100',$4) returning id`, [loja, cliente, logradouro, bairro],
    )).id
    const mb = await motoboy(true)
    const id = await pedido({ status: 'pronto', motoboy: mb })
    await poolSuper.query('update public.pedidos set endereco_id = $2 where id = $1', [id, end])
    await mudar(id, 'saiu_entrega')
    const corrida = (await envios(id)).find((l) => l.motoboy_id === mb)!
    return corrida.payload.variaveis!.endereco!
  }

  it('corrida ao motoboy não repete o bairro quando a rua já termina nele (sem acento e sem maiúscula)', async () => {
    expect(await enderecoDaCorrida('Rua Doutor Zuquim, Limão', 'Limão')).toBe('Rua Doutor Zuquim, Limão 100')
    expect(await enderecoDaCorrida('Rua Doutor Zuquim - limao', 'LIMÃO')).toBe('Rua Doutor Zuquim - limao 100')
  })

  it('corrida ao motoboy traz o bairro quando a rua não o traz', async () => {
    expect(await enderecoDaCorrida('Rua Doutor Zuquim', 'Limão')).toBe('Rua Doutor Zuquim 100, Limão')
  })

  it('motoboy sem telefone ou pedido sem motoboy: nenhuma corrida enfileirada', async () => {
    const semFone = await motoboy(false)
    const a = await pedido({ status: 'pronto', motoboy: semFone })
    await mudar(a, 'saiu_entrega')
    const b = await pedido({ status: 'pronto', motoboy: null })
    await mudar(b, 'saiu_entrega')
    expect((await envios(a)).filter((l) => l.motoboy_id)).toHaveLength(0)
    expect((await envios(b)).filter((l) => l.motoboy_id)).toHaveLength(0)
  })

it('o aviso de status ao cliente aparece na conversa como mensagem da loja', async () => {
    const conv = await conversa(new Date())
    const id = await pedido({ conversa: conv })
    await mudar(id, 'em_preparo')
    await mudar(id, 'em_preparo')
    const m = (await poolSuper.query(
      "select direcao, autor, tipo, conteudo from public.mensagens where conversa_id = $1", [conv])).rows
    expect(m).toHaveLength(1)
    expect(m[0]).toMatchObject({ direcao: 'saida', autor: 'ia', tipo: 'texto' })
    expect(m[0].conteudo).toMatch(/em preparo/)
    expect(m[0].conteudo).not.toContain('{{')
  })

  it('fora da janela sem template ativo: nada enfileirado, nada na conversa', async () => {
    const velha = await conversa(new Date(Date.now() - 30 * 3600_000))
    await ativarTemplate('pedido.em_preparo', false)
    const id = await pedido({ conversa: velha })
    await mudar(id, 'em_preparo')
    const m = await poolSuper.query('select 1 from public.mensagens where conversa_id = $1', [velha])
    expect(m.rows).toHaveLength(0)
  })

  it('corrida com vários pedidos: um aviso só ao motoboy, com a lista dos pedidos', async () => {
    const mb = await motoboy(true)
    const corrida = (await um<{ id: string }>(
      "insert into public.corridas (loja_id, motoboy_id, status) values ($1,$2,'despachada') returning id", [loja, mb])).id
    const a = await pedido({ status: 'pronto', motoboy: mb, corrida, ordem: 1, pagamento: 'pix' })
    const b = await pedido({ status: 'pronto', motoboy: mb, corrida, ordem: 2, pagamento: 'dinheiro', troco: 10000 })
    await poolApi.query("update public.pedidos set status = 'saiu_entrega' where corrida_id = $1", [corrida])
    const todos = (await poolSuper.query(
      "select pedido_id, payload from public.envios where motoboy_id = $1", [mb])).rows
    expect(todos).toHaveLength(1)
    const cods = (await poolSuper.query('select id, codigo from public.pedidos where id = any($1)', [[a, b]])).rows
    const cod = (id: string) => cods.find((r) => r.id === id).codigo as string
    const v = todos[0].payload.variaveis
    expect(v.pedido_codigo).toBe(cod(a) + ', ' + cod(b))
    expect(v.pagamento).toContain(cod(a) + ': Pix (total R$ 35,00)')
    expect(v.pagamento).toContain(cod(b) + ': Dinheiro, cobrar R$ 35,00, troco para R$ 100,00')
    // Soma do dinheiro que ele devolve à loja: só o pedido em dinheiro (total, o troco fica de fora).
    expect(v.pagamento).toContain('Dinheiro a devolver à loja no fim: R$ 35,00')
    expect(v.valor_motoboy).toBe('R$ 16,00')
  })

  it('corrida com cartão: o aviso diz quanto cobrar e não soma dinheiro', async () => {
    const mb = await motoboy(true)
    const id = await pedido({ status: 'pronto', motoboy: mb, pagamento: 'credito' })
    await mudar(id, 'saiu_entrega')
    const v = (await envios(id)).find((l) => l.motoboy_id === mb)!.payload.variaveis as { pagamento: string }
    expect(v.pagamento).toBe('Cartão de crédito na entrega, cobrar R$ 35,00')
  })

  it('o zap lê o telefone do motoboy pela função, sem acesso às tabelas', async () => {
    const mb = await motoboy(true)
    const r = await poolSuper.query('select public.telefone_cifrado_motoboy($1) as t', [mb])
    expect(Buffer.from(r.rows[0].t).toString()).toBe('cifrado-de-teste')
  })
})
