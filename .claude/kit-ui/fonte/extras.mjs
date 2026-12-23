// Completa a loja principal pela api do laboratório: caixa aberto, chamados, pedidos em preparo,
// prontos. Usa só 127.0.0.1. Chamado pelo subir.mjs.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const AUTH = 'http://127.0.0.1:54610', API = 'http://127.0.0.1:3642'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const login = await (await fetch(`${AUTH}/auth/v1/token?grant_type=id_token`, {
  method: 'POST', body: JSON.stringify({ id_token: `${b64({ alg: 'none' })}.${b64({ email: 'patricia-r12@fornadadoceria.lab', name: 'Patrícia Rocha' })}.x` }),
})).json()
let loja
const api = async (metodo, caminho, corpo) => {
  const r = await fetch(`${API}/v1${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${login.access_token}`, ...(loja ? { 'x-loja-id': loja } : {}), ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const t = await r.text()
  if (!r.ok) console.log(`   extra não criado: ${metodo} ${caminho} -> ${r.status} ${t.slice(0, 160)}`)
  return r.ok ? JSON.parse(t || 'null') : null
}
loja = (await api('GET', '/lojas')).itens.find((l) => l.nome === 'Fornada Doceria & Café').id

await api('POST', '/caixa/abrir', { saldo_inicial_centavos: 15000 })
await api('POST', '/suporte/chamados', { assunto: 'Não consigo imprimir a comanda da cozinha', mensagem: 'Desde ontem a impressão sai em branco. Podem ajudar?' })
await api('POST', '/suporte/chamados', { assunto: 'Dúvida sobre a taxa de entrega por bairro', mensagem: 'Como cadastro um bairro com taxa diferente?' })

const sim = fileURLToPath(new URL('../../../backend/scripts/personas/clientes_simulados.mjs', import.meta.url))
const env = { ...process.env, PERSONAS_DB_URL: 'postgresql://postgres:personas_dev@127.0.0.1:54399/whaviso_enxame', PERSONAS_AUTH_URL: AUTH, PERSONAS_API_URL: API }
const nomes = ['Marina', 'Otávio', 'Renata', 'Sérgio', 'Lúcia', 'Vitor']
for (const [i, nome] of nomes.entries()) {
  try {
    execFileSync(process.execPath, [sim, 'pedido', '--loja', loja, '--origem', i % 2 ? 'ifood' : 'whatsapp', '--cliente', nome,
      '--telefone', `+55119000000${10 + i}`, '--modalidade', 'entrega', '--rua', 'Rua Fictícia', '--numero', String(100 + i),
      '--bairro', 'Moema', '--itens', 'Brownie x2; Cappuccino', '--pagamento', 'pix'], { env, stdio: ['ignore', 'ignore', 'pipe'] })
  } catch (e) { console.log(`   pedido de ${nome} não criado: ${String(e.stderr).slice(0, 200)}`) }
}
const lista = await api('GET', '/pedidos')
const novos = Object.values(lista?.colunas ?? {}).flatMap((c) => c.itens ?? c.pedidos ?? []).filter((p) => nomes.includes(p.cliente_nome ?? p.cliente?.nome))
// Dois ficam prontos, dois em preparo, mais um pronto e um novo.
const rotas = [['em_preparo', 'pronto'], ['em_preparo', 'pronto'], ['em_preparo'], ['em_preparo'], ['em_preparo', 'pronto'], []]
for (const [i, p] of novos.entries()) for (const para of rotas[i] ?? []) await api('POST', `/pedidos/${p.id}/status`, { para })
console.log(`>> extras: ${novos.length} pedidos de entrega, caixa aberto, 2 chamados`)
