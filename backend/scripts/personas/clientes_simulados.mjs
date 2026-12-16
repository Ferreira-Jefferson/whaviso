// Clientes simulados do laboratório de personas (só dev).
//
// No laboratório não há WhatsApp real (Meta), atendente com LLM nem iFood homologado. Este
// script faz o papel do CANAL: cria o pedido de um cliente numa loja como se ele chegasse
// pelo WhatsApp ou pelo iFood. O pedido passa pela api de verdade (mesmo montador, mesmo
// preço do servidor, mesmo kanban); só a marca de origem é ajustada no banco depois, porque
// a criação manual da api sempre grava origem 'manual'.
//
// Uso (de dentro de backend/):
//   node scripts/personas/clientes_simulados.mjs lojas
//   node scripts/personas/clientes_simulados.mjs cardapio --loja "<nome da loja>"
//   node scripts/personas/clientes_simulados.mjs pedido --loja "<nome da loja>" --origem whatsapp|ifood \
//        --cliente "Nome" --telefone "+5511988887777" --modalidade entrega|retirada \
//        [--rua "Rua X" --numero 10 --bairro "Pinheiros" [--lat -23.55 --lng -46.63]] \
//        --itens "Temaki de salmão x2 [Grande]; Coca lata" [--pagamento pix|dinheiro|credito|debito] \
//        [--troco 10000] [--obs "sem cebola"] \
//        [--data 18/12/2026 --hora 10:00 [--sinal 7500]]
//   node scripts/personas/clientes_simulados.mjs conversa --loja X --texto "..." [--telefone ...] [--nome ...] [--espera seg]
//   node scripts/personas/clientes_simulados.mjs botao --loja X --id <id do botão> [--titulo "Rótulo"] [--telefone ...] [--espera seg]
//   (o mesmo clique sai com: conversa --loja X --botao <id>)
//   node scripts/personas/clientes_simulados.mjs asaas-preparar --loja X
//   node scripts/personas/clientes_simulados.mjs pix-cobrar --loja X --pedido CODIGO
//   node scripts/personas/clientes_simulados.mjs pix-confirmar --loja X --pedido CODIGO [--valor centavos]
// --loja aceita o id, o e-mail do dono ou um pedaço do nome.
// Encomenda: --data (dd/mm/aaaa ou aaaa-mm-dd) e --hora (hh:mm, padrão 12:00) agendam o pedido
// no horário de Brasília; --sinal informa o sinal já recebido, em centavos. Sem --data o pedido é imediato.
// Itens: "Nome do item xN [opção, opção]". Grupo obrigatório sem opção informada usa a opção
// padrão (ou a primeira). A taxa de entrega vem da zona da loja que cobre o endereço: bairro, ou raio/polígono com --lat e --lng.
import pg from 'pg'
import { createHmac, randomUUID } from 'node:crypto'

const DB_URL = process.env.PERSONAS_DB_URL ?? 'postgresql://postgres:personas_dev@127.0.0.1:54399/whaviso_personas'
const AUTH = process.env.PERSONAS_AUTH_URL ?? 'http://127.0.0.1:54398'
const API = process.env.PERSONAS_API_URL ?? 'http://127.0.0.1:3001'
const ZAP = process.env.PERSONAS_ZAP_URL ?? 'http://127.0.0.1:3102'
// Segredos de mentira do laboratório: os mesmos que o subir.sh passa aos serviços.
const MASTER = process.env.PERSONAS_MASTER_KEY ?? 'laboratorio-personas-chave-mestra-local-0001'
const META_SEGREDO = process.env.PERSONAS_META_SEGREDO ?? 'laboratorio-personas-segredo-meta-0001'
const ASAAS_TOKEN = process.env.PERSONAS_ASAAS_TOKEN ?? 'laboratorio-personas-token-webhook-asaas-0001'
const OPERADORA_ID = '00000000-0000-4000-8000-00000000f001'
const pool = new pg.Pool({ connectionString: DB_URL, max: 2 })

const [cmd, ...resto] = process.argv.slice(2)
const opt = (n) => { const i = resto.indexOf(`--${n}`); return i >= 0 ? resto[i + 1] : undefined }
/** "18/12/2026" ou "2026-12-18" + "10:00" -> ISO com offset de Brasília (sem horário de verão desde 2019). */
function instanteDaEncomenda(data, hora) {
  if (!data) return undefined
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data)
  const dia = br ? `${br[3]}-${br[2]}-${br[1]}` : data
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error(`--data inválida: "${data}" (use dd/mm/aaaa)`)
  const h = hora ?? '12:00'
  if (!/^\d{2}:\d{2}$/.test(h)) throw new Error(`--hora inválida: "${h}" (use hh:mm)`)
  return `${dia}T${h}:00-03:00`
}
const q = async (s, p = []) => (await pool.query(s, p)).rows
const brl = (c) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`

const SELECT_LOJA = `select l.id, l.nome, l.conta_id, c.dono_user_id, u.email as dono_email
                       from public.lojas l join public.contas c on c.id = l.conta_id join auth.users u on u.id = c.dono_user_id`

/** A loja vem do id (uuid), do e-mail do dono ou de um pedaço do nome, nessa ordem. */
async function acharLoja(ref) {
  const r = (ref ?? '').trim()
  if (!r) throw new Error('informe --loja (id, e-mail do dono ou nome). Rode: lojas')
  let ls
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r)) {
    ls = await q(`${SELECT_LOJA} where l.id = $1`, [r])
    if (!ls.length) throw new Error(`nenhuma loja com o id ${r}. Rode: lojas`)
  } else if (r.includes('@')) {
    ls = await q(`${SELECT_LOJA} where lower(u.email) = lower($1) order by l.criado_em`, [r])
    if (!ls.length) throw new Error(`nenhum dono com o e-mail ${r}. Rode: lojas`)
    if (ls.length > 1) throw new Error(`o dono ${r} tem mais de uma loja, use o id: ${ls.map((l) => `${l.nome} (${l.id})`).join(' | ')}`)
  } else {
    ls = await q(`${SELECT_LOJA} where l.nome ilike $1 order by l.criado_em`, [`%${r}%`])
    if (!ls.length) throw new Error(`nenhuma loja com nome parecido com "${r}". Rode: lojas`)
    if (ls.length > 1) throw new Error(`mais de uma loja bate com "${r}": ${ls.map((l) => `${l.nome} (${l.id})`).join(' | ')}`)
  }
  return ls[0]
}

async function sessaoDe(userId) {
  const r = await fetch(`${AUTH}/laboratorio/sessao`, { method: 'POST', body: JSON.stringify({ user_id: userId }) })
  const sessao = await r.json()
  if (!sessao.access_token) throw new Error(`auth local recusou: ${JSON.stringify(sessao)}`)
  return sessao.access_token
}

async function acharPedido(loja, codigo) {
  const ps = await q(`select id, codigo, total_centavos, sinal_centavos, status from public.pedidos where loja_id = $1 and codigo ilike $2 order by criado_em desc`, [loja.id, codigo])
  if (!ps.length) throw new Error(`nenhum pedido com o código "${codigo}" em "${loja.nome}"`)
  if (ps.length > 1) throw new Error(`mais de um pedido bate com "${codigo}": ${ps.map((p) => p.codigo).join(' | ')}`)
  return ps[0]
}

/** Cifra com a MESMA MASTER_KEY do zap e da api: o código do repo (TS) roda pelo tsx, sem duplicar a cifra. */
async function carregarCifra() {
  const { register } = await import('tsx/esm/api')
  register()
  const { criarCifra } = await import('../../packages/shared/src/cifra/index.ts')
  return criarCifra(MASTER)
}

/** Garante o número de WhatsApp (falso) da loja: o webhook do zap acha a loja por ele. */
async function garantirNumero(loja) {
  const ja = (await q(`select id, phone_number_id from public.numeros_whatsapp where loja_id = $1 and status = 'conectado' order by criado_em limit 1`, [loja.id]))[0]
  if (ja) return ja
  const cifra = await carregarCifra()
  const phoneNumberId = `lab-${loja.id.replaceAll('-', '').slice(0, 16)}`
  const token = cifra.cifrar(Buffer.from('token-whatsapp-de-laboratorio'))
  const novo = (await q(
    `insert into public.numeros_whatsapp (loja_id, phone_number_id, waba_id, numero_hash, token_cifrado, status, verificado)
     values ($1, $2, 'waba-laboratorio', $3, $4, 'conectado', true) returning id, phone_number_id`,
    [loja.id, phoneNumberId, cifra.hashTelefone('+5511900000000'), token]))[0]
  return novo
}

async function api(token, loja, metodo, caminho, corpo) {
  const r = await fetch(`${API}/v1${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(loja ? { 'x-loja-id': loja } : {}), ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const t = await r.text()
  let j
  try { j = JSON.parse(t) } catch { j = t }
  return { status: r.status, corpo: j }
}

async function gruposDoItem(item) {
  return q(
    `with herdados as (
       select cg.grupo_id, cg.ordem from public.categoria_grupos cg where cg.categoria_id = $1
       except select ig.grupo_id, cg2.ordem from public.item_grupos ig
         join public.categoria_grupos cg2 on cg2.grupo_id = ig.grupo_id and cg2.categoria_id = $1
        where ig.item_id = $2 and not ig.incluir
     ), proprios as (select grupo_id, ordem from public.item_grupos where item_id = $2 and incluir)
     select g.id, g.nome, g.obrigatorio, g.min_escolhas, g.aplica_a_opcao_id
       from public.grupos_opcoes g where g.id in (select grupo_id from herdados union select grupo_id from proprios)`,
    [item.categoria_id, item.id])
}

async function main() {
  if (cmd === 'lojas') {
    for (const l of await q(`${SELECT_LOJA} order by l.criado_em`))
      console.log(`${l.nome}  (id: ${l.id}, dono: ${l.dono_email})`)
    return
  }
  if (cmd === 'cardapio') {
    const loja = await acharLoja(opt('loja'))
    for (const it of await q(`select i.id, i.nome, i.preco_centavos, i.categoria_id, c.nome categoria from public.itens i
                                join public.categorias c on c.id = i.categoria_id where i.loja_id = $1 order by c.ordem, i.ordem`, [loja.id])) {
      const gs = await gruposDoItem(it)
      const det = []
      for (const g of gs) {
        const ops = await q('select nome, preco_centavos from public.opcoes where grupo_id = $1 order by ordem', [g.id])
        det.push(`${g.nome}${g.obrigatorio ? '*' : ''}: ${ops.map((o) => o.nome + (o.preco_centavos ? ` +${brl(o.preco_centavos)}` : '')).join(', ')}`)
      }
      console.log(`[${it.categoria}] ${it.nome} ${brl(it.preco_centavos)}${det.length ? `  { ${det.join(' | ')} }` : ''}`)
    }
    return
  }
  if (cmd === 'conversa') return conversa()
  if (cmd === 'botao') return conversa({ botao: opt('id') ?? opt('botao') })
  if (cmd === 'asaas-preparar') return asaasPreparar()
  if (cmd === 'pix-cobrar') return pixCobrar()
  if (cmd === 'pix-confirmar') return pixConfirmar()
  if (cmd !== 'pedido') {
    console.log('comandos: lojas | cardapio --loja X | pedido --loja X ... | conversa --loja X --texto "..." | botao --loja X --id <botão> | asaas-preparar --loja X | pix-cobrar --loja X --pedido COD | pix-confirmar --loja X --pedido COD [--valor centavos] (ver cabeçalho do arquivo)')
    return
  }

  const loja = await acharLoja(opt('loja'))
  const origem = opt('origem') ?? 'whatsapp'
  if (!['whatsapp', 'ifood'].includes(origem)) throw new Error('origem deve ser whatsapp ou ifood')
  const modalidade = opt('modalidade') ?? 'entrega'
  const tk = await sessaoDe(loja.dono_user_id)

  // Cliente: cria, ou reaproveita pelo telefone.
  const telefone = opt('telefone') ?? `+55119${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`
  let r = await api(tk, loja.id, 'POST', '/clientes/buscar', { telefone })
  let clienteId = r.status === 200 ? (r.corpo.id ?? r.corpo.cliente?.id ?? r.corpo.itens?.[0]?.id) : undefined
  if (!clienteId) {
    r = await api(tk, loja.id, 'POST', '/clientes', { telefone, nome: opt('cliente') ?? 'Cliente' })
    if (r.status >= 300) throw new Error(`criar cliente falhou ${r.status}: ${JSON.stringify(r.corpo)}`)
    clienteId = r.corpo.id ?? r.corpo.cliente?.id
  }

  let enderecoId
  let taxa = 0
  let zonaId = null
  if (modalidade === 'entrega') {
    const bairro = opt('bairro') ?? 'Centro'
    r = await api(tk, loja.id, 'POST', `/clientes/${clienteId}/enderecos`, {
      logradouro: opt('rua') ?? 'Rua das Flores', numero: opt('numero') ?? '100', bairro, cidade: opt('cidade') ?? 'São Paulo', uf: 'SP',
    })
    if (r.status >= 300) throw new Error(`criar endereço falhou ${r.status}: ${JSON.stringify(r.corpo)}`)
    enderecoId = r.corpo.id ?? r.corpo.endereco?.id
    // A zona vem do resolver da própria api (bairro, polígono ou raio), a mesma regra do pedido à mão.
    // Raio e polígono precisam de coordenadas: passe --lat e --lng.
    const lat = opt('lat'); const lng = opt('lng')
    const rz = await api(tk, loja.id, 'POST', '/zonas/resolver', {
      bairro, ...(lat && lng ? { lat: Number(lat), lng: Number(lng) } : {}),
    })
    if (rz.status < 300 && rz.corpo && rz.corpo.fora_da_area === false) { taxa = rz.corpo.taxa_cliente_centavos; zonaId = rz.corpo.zona_id }
    else console.log(`aviso: bairro "${bairro}" não tem zona cadastrada nesta loja (taxa 0; fora da área?)`)
  }

  const itens = []
  for (const bruto of (opt('itens') ?? '').split(';').map((s) => s.trim()).filter(Boolean)) {
    const m = bruto.match(/^(.*?)(?:\s+x(\d+))?\s*(?:\[(.*)\])?$/i)
    const nome = m[1].trim()
    const qtd = Number(m[2] ?? 1)
    const pedidas = (m[3] ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    const its = await q(`select id, nome, categoria_id from public.itens where loja_id = $1 and nome ilike $2 order by length(nome) limit 1`, [loja.id, `%${nome}%`])
    if (!its[0]) throw new Error(`item "${nome}" não existe na loja ${loja.nome}`)
    const opcoes = []
    for (const g of await gruposDoItem(its[0])) {
      const ops = await q('select id, nome, padrao from public.opcoes where grupo_id = $1 order by ordem', [g.id])
      const escolhidas = ops.filter((o) => pedidas.includes(o.nome.toLowerCase()))
      if (escolhidas.length) opcoes.push(...escolhidas.map((o) => o.id))
      else if (g.obrigatorio && !g.aplica_a_opcao_id && ops.length) opcoes.push((ops.find((o) => o.padrao) ?? ops[0]).id)
    }
    itens.push({ item_id: its[0].id, quantidade: qtd, opcoes_ids: opcoes })
  }
  if (!itens.length) throw new Error('informe --itens')

  const pagamento = opt('pagamento')
  const agendadoPara = instanteDaEncomenda(opt('data'), opt('hora'))
  r = await api(tk, loja.id, 'POST', '/pedidos', {
    cliente_id: clienteId, modalidade, ...(enderecoId ? { endereco_id: enderecoId } : {}), taxa_entrega_centavos: taxa,
    observacao: opt('obs') ?? null, itens, chave_idempotencia: randomUUID(),
    ...(agendadoPara ? { agendado_para: agendadoPara, ...(opt('sinal') ? { sinal_centavos: Number(opt('sinal')) } : {}) } : {}),
    ...(pagamento ? { forma_pagamento: pagamento } : {}), ...(opt('troco') ? { troco_para_centavos: Number(opt('troco')) } : {}),
  })
  if (r.status >= 300) throw new Error(`criar pedido falhou ${r.status}: ${JSON.stringify(r.corpo)}`)
  const pedidoId = r.corpo.id ?? r.corpo.pedido?.id
  const numero = origem === 'whatsapp'
    ? (await q('select id from public.numeros_whatsapp where loja_id = $1 limit 1', [loja.id]))[0]?.id ?? null : null
  await q('update public.pedidos set origem = $2, zona_id = coalesce($3, zona_id), numero_whatsapp_id = coalesce($4, numero_whatsapp_id) where id = $1',
    [pedidoId, origem, zonaId, numero])
  // O UPDATE acima é silencioso: sem este aviso, a tela aberta continua com o cartão "Manual" até recarregar.
  await q('select pg_notify($1, $2)', ['whaviso_eventos', JSON.stringify({
    tipo: 'pedido.atualizado', loja_id: loja.id, ocorrido_em: new Date().toISOString(),
    payload: { pedido_id: pedidoId, loja_id: loja.id, status: 'novo' },
  })])
  const p = (await q('select codigo, total_centavos from public.pedidos where id = $1', [pedidoId]))[0]
  console.log(`pedido ${p.codigo} criado em "${loja.nome}" via ${origem} (${modalidade}), total ${brl(p.total_centavos)}`)
}

// ---- conversa: o cliente fala com o atendente (LLM falso) pelo zap, como se fosse o WhatsApp ----------------
// Posta no webhook do zap uma mensagem assinada (HMAC com o segredo do laboratório) e espera as respostas
// que o atendente grava em `mensagens`. Mesmo caminho do WhatsApp real, só que sem a Meta.
// Com `botao` (id), manda o clique de um botão de resposta (interactive.button_reply) em vez de texto.
async function conversa({ botao = opt('botao') } = {}) {
  const loja = await acharLoja(opt('loja'))
  const texto = opt('texto')
  if (!texto && !botao) throw new Error('informe --texto "mensagem do cliente" ou --botao <id do botão>')
  const telefone = opt('telefone') ?? '+5511988887001'
  const espera = Number(opt('espera') ?? 25) * 1000
  const numero = await garantirNumero(loja)
  const cifra = await carregarCifra()
  const e164 = cifra.normalizarTelefoneBR(telefone)
  if (!e164) throw new Error(`telefone inválido: ${telefone}`)
  const desde = new Date(Date.now() - 1000)

  const corpo = JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ id: 'waba-laboratorio', changes: [{ field: 'messages', value: {
      messaging_product: 'whatsapp',
      metadata: { phone_number_id: numero.phone_number_id, display_phone_number: '5511900000000' },
      contacts: [{ profile: { name: opt('nome') ?? 'Cliente' }, wa_id: e164.slice(1) }],
      messages: [{ from: e164.slice(1), id: `wamid.lab.in.${randomUUID()}`, timestamp: String(Math.floor(Date.now() / 1000)), ...(botao
        ? { type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: botao, title: opt('titulo') ?? botao } } }
        : { type: 'text', text: { body: texto } }) }],
    } }] }],
  })
  const assinatura = `sha256=${createHmac('sha256', META_SEGREDO).update(corpo).digest('hex')}`
  const resp = await fetch(`${ZAP}/webhook/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': assinatura }, body: corpo })
  if (!resp.ok) throw new Error(`o zap recusou o webhook (${resp.status}): ${await resp.text()}`)
  console.log(`cliente (${cifra.mascararTelefone(e164)}) -> "${loja.nome}": ${botao ? `[botão ${botao}]` : texto}`)

  const hash = cifra.hashTelefone(e164)
  const lidas = new Set()
  const limite = Date.now() + espera
  let ultimaNova = 0
  while (Date.now() < limite) {
    const novas = await q(
      `select m.id, m.autor, m.tipo, m.conteudo, c.status as conversa_status
         from public.mensagens m join public.conversas c on c.id = m.conversa_id join public.clientes cl on cl.id = c.cliente_id
        where m.loja_id = $1 and cl.telefone_hash = $2 and m.direcao = 'saida' and m.criado_em >= $3 order by m.criado_em`,
      [loja.id, hash, desde])
    for (const m of novas) {
      if (lidas.has(m.id)) continue
      lidas.add(m.id); ultimaNova = Date.now()
      console.log(`${m.autor === 'humano' ? 'atendente' : 'loja'} (${m.autor}): ${m.conteudo ?? `[${m.tipo}]`}`)
    }
    if (lidas.size > 0 && Date.now() - ultimaNova > 3000) break
    await new Promise((r) => setTimeout(r, 500))
  }
  if (lidas.size === 0) console.log('sem resposta no prazo (o atendente pode estar parado, ou a conversa foi para um humano)')
  const [c] = await q(`select c.status from public.conversas c join public.clientes cl on cl.id = c.cliente_id where c.loja_id = $1 and cl.telefone_hash = $2 order by c.criado_em desc limit 1`, [loja.id, hash])
  if (c) console.log(`conversa: ${c.status}`)
}

// ---- Asaas falso: preparar a loja, cobrar e confirmar o Pix -----------------------------------------------
async function asaasPreparar() {
  const loja = await acharLoja(opt('loja'))
  const op = await sessaoDe(OPERADORA_ID)
  const dono = await sessaoDe(loja.dono_user_id)
  let r = await api(op, null, 'PUT', '/pagamentos/psp/credencial', { chave: 'chave-asaas-plataforma-laboratorio' })
  if (r.status >= 300) throw new Error(`credencial do PSP falhou ${r.status}: ${JSON.stringify(r.corpo)}`)
  r = await api(op, null, 'PUT', '/pagamentos/psp/subcontas', {
    loja_id: loja.id, api_key: 'chave-asaas-subconta-laboratorio', customer_ref: 'cus_laboratorio', subconta_ref: 'sub_laboratorio', status_kyc: 'aprovada',
  })
  if (r.status >= 300) throw new Error(`subconta do PSP falhou ${r.status}: ${JSON.stringify(r.corpo)}`)
  r = await api(dono, loja.id, 'PUT', '/pagamentos/config', { pix_modo: 'intermediado' })
  if (r.status >= 300) throw new Error(`config de pagamento falhou ${r.status}: ${JSON.stringify(r.corpo)}`)
  console.log(`"${loja.nome}": Pix intermediado pelo Asaas de laboratório, subconta aprovada`)
}

async function pixCobrar() {
  const loja = await acharLoja(opt('loja'))
  const pedido = await acharPedido(loja, opt('pedido') ?? '')
  const dono = await sessaoDe(loja.dono_user_id)
  const r = await api(dono, loja.id, 'POST', `/pagamentos/pedidos/${pedido.id}/intermediado`, { meio: 'pix' })
  if (r.status >= 300) throw new Error(`cobrança falhou ${r.status}: ${JSON.stringify(r.corpo)}`)
  const p = (await q(`select valor_centavos, charge_ref from public.pagamentos where pedido_id = $1 and provider = 'asaas' and status = 'pendente' order by criado_em desc limit 1`, [pedido.id]))[0]
  console.log(`cobrança ${p?.charge_ref} do pedido ${pedido.codigo}: ${brl(p?.valor_centavos ?? 0)} pendente`)
}

/** Confirma o Pix da cobrança pendente do pedido, como o Asaas faria. --valor menor que a cobrança = pagamento parcial. */
async function pixConfirmar() {
  const loja = await acharLoja(opt('loja'))
  const pedido = await acharPedido(loja, opt('pedido') ?? '')
  let p = (await q(`select id, valor_centavos, valor_pedido_centavos, charge_ref from public.pagamentos where pedido_id = $1 and provider = 'asaas' and status = 'pendente' order by criado_em desc limit 1`, [pedido.id]))[0]
  if (!p) { await pixCobrar(); p = (await q(`select id, valor_centavos, valor_pedido_centavos, charge_ref from public.pagamentos where pedido_id = $1 and provider = 'asaas' and status = 'pendente' order by criado_em desc limit 1`, [pedido.id]))[0] }
  if (!p) throw new Error('não há cobrança pendente do Asaas neste pedido')
  const valor = opt('valor') ? Number(opt('valor')) : p.valor_centavos
  if (!Number.isInteger(valor) || valor <= 0 || valor > p.valor_centavos) throw new Error(`--valor deve ser um inteiro de centavos entre 1 e ${p.valor_centavos}`)
  // O webhook do Asaas não traz o quanto o cliente pagou além do value da cobrança. Para o pagamento parcial, o
  // laboratório reduz o valor da cobrança pendente no banco antes de confirmar (mesmo truque do `origem` do pedido).
  // O sinal e o caixa somam `coalesce(valor_pedido_centavos, valor_centavos)` (migration 0144): a parte do pedido
  // acompanha o parcial na mesma proporção, senão o sinal contaria o valor cheio e a taxa repassada ficaria inteira.
  if (valor !== p.valor_centavos) {
    const parteDoPedido = p.valor_pedido_centavos == null ? null : Math.min(valor, Math.max(1, Math.round(p.valor_pedido_centavos * valor / p.valor_centavos)))
    await q('update public.pagamentos set valor_centavos = $2, valor_pedido_centavos = $3 where id = $1', [p.id, valor, parteDoPedido])
  }
  const corpo = JSON.stringify({ event: 'PAYMENT_RECEIVED', payment: { id: p.charge_ref, value: valor / 100, netValue: valor / 100 - 0.99 } })
  const resp = await fetch(`${API}/v1/pagamentos/webhooks/psp/asaas`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'asaas-access-token': ASAAS_TOKEN }, body: corpo })
  if (!resp.ok) throw new Error(`webhook do PSP recusado (${resp.status}): ${await resp.text()}`)
  await q('select pg_notify($1, $2)', ['whaviso_eventos', JSON.stringify({
    tipo: 'pedido.atualizado', loja_id: loja.id, ocorrido_em: new Date().toISOString(),
    payload: { pedido_id: pedido.id, loja_id: loja.id, status: pedido.status },
  })])
  const depois = (await q('select total_centavos, sinal_centavos from public.pedidos where id = $1', [pedido.id]))[0]
  console.log(`Pix de ${brl(valor)} confirmado no pedido ${pedido.codigo} (${valor === p.valor_centavos ? 'total da cobrança' : 'parcial'}); sinal ${brl(depois.sinal_centavos)} de ${brl(depois.total_centavos)}`)
}

main().catch((e) => { console.error(`erro: ${e.message}`); process.exitCode = 1 }).finally(() => pool.end())
