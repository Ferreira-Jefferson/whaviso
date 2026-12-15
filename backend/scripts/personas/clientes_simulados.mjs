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
// Encomenda: --data (dd/mm/aaaa ou aaaa-mm-dd) e --hora (hh:mm, padrão 12:00) agendam o pedido
// no horário de Brasília; --sinal informa o sinal já recebido, em centavos. Sem --data o pedido é imediato.
// Itens: "Nome do item xN [opção, opção]". Grupo obrigatório sem opção informada usa a opção
// padrão (ou a primeira). A taxa de entrega vem da zona da loja que cobre o endereço: bairro, ou raio/polígono com --lat e --lng.
import pg from 'pg'
import { randomUUID } from 'node:crypto'

const DB_URL = process.env.PERSONAS_DB_URL ?? 'postgresql://postgres:personas_dev@127.0.0.1:54399/whaviso_personas'
const AUTH = process.env.PERSONAS_AUTH_URL ?? 'http://127.0.0.1:54398'
const API = process.env.PERSONAS_API_URL ?? 'http://127.0.0.1:3001'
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

async function acharLoja(nome) {
  const ls = await q(
    `select l.id, l.nome, l.conta_id, c.dono_user_id from public.lojas l join public.contas c on c.id = l.conta_id
      where l.nome ilike $1 order by l.criado_em`, [`%${nome}%`])
  if (!ls.length) throw new Error(`nenhuma loja com nome parecido com "${nome}". Rode: lojas`)
  if (ls.length > 1) throw new Error(`mais de uma loja bate com "${nome}": ${ls.map((l) => l.nome).join(' | ')}`)
  return ls[0]
}

async function api(token, loja, metodo, caminho, corpo) {
  const r = await fetch(`${API}/v1${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, 'x-loja-id': loja, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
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
    for (const l of await q(`select l.nome, u.email from public.lojas l join public.contas c on c.id = l.conta_id
                              join auth.users u on u.id = c.dono_user_id order by l.criado_em`))
      console.log(`${l.nome}  (dono: ${l.email})`)
    return
  }
  if (cmd === 'cardapio') {
    const loja = await acharLoja(opt('loja') ?? '')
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
  if (cmd !== 'pedido') { console.log('comandos: lojas | cardapio --loja X | pedido --loja X ... (ver cabeçalho do arquivo)'); return }

  const loja = await acharLoja(opt('loja') ?? '')
  const origem = opt('origem') ?? 'whatsapp'
  if (!['whatsapp', 'ifood'].includes(origem)) throw new Error('origem deve ser whatsapp ou ifood')
  const modalidade = opt('modalidade') ?? 'entrega'
  const sessao = await (await fetch(`${AUTH}/laboratorio/sessao`, { method: 'POST', body: JSON.stringify({ user_id: loja.dono_user_id }) })).json()
  if (!sessao.access_token) throw new Error(`auth local recusou: ${JSON.stringify(sessao)}`)
  const tk = sessao.access_token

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

main().catch((e) => { console.error(`erro: ${e.message}`); process.exitCode = 1 }).finally(() => pool.end())
