// Semente por etapa do laboratório de personas (só dev).
//
// Cria o estado de uma persona até uma etapa da trilha, para a rodada rodar a persona em
// trechos paralelos. Tudo passa pela api real do laboratório, com o login do auth local (o mesmo
// caminho do navegador): a operadora aprova o e-mail, o dono entra, cria a conta e as lojas, e
// configura horários, zonas, motoboys, mesas, cardápio, Pix e equipe. Sem SQL nas tabelas de negócio.
//
// Uso (de dentro de backend/, com o laboratório no ar):
//   node scripts/personas/semente_etapa.mjs <cida|kenji|patricia> --ate <etapa> [--trecho <n>]
//        [--email <e-mail>] [--nome "<nome>"]
//   node scripts/personas/semente_etapa.mjs etapas        # lista as etapas com semente
//
// --trecho <n>  usa o e-mail "<persona>-t<n>@<domínio da ficha>" (ex.: cida-t2@marmitariadacida.lab),
//               para trechos paralelos não se misturarem. Sem --trecho, usa o e-mail da ficha.
// --ate <etapa> semeia todas as etapas até esta, na ordem do ciclo. Etapas sem semente (canais,
//               pedidos, caixa...) não fazem nada: a persona as faz pela tela.
//
// Idempotente: rodar de novo com o mesmo e-mail pula o que já existe.
// Os dados vêm das fichas em docs/qa/personas/. O que a ficha não diz (endereço, Pix, horários
// de Kenji e Patrícia, valor do motoboy) foi inventado aqui, sempre fictício.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const AUTH = process.env.PERSONAS_AUTH_URL ?? 'http://127.0.0.1:54398'
const API = process.env.PERSONAS_API_URL ?? 'http://127.0.0.1:3001'
const ESTADO = resolve(process.env.PERSONAS_ESTADO ?? fileURLToPath(new URL('../../../.claude/personas-qa/estado', import.meta.url)))
const OPERADORA_ID = '00000000-0000-4000-8000-00000000f001'

// Ordem das etapas com semente (ids do catálogo da trilha, mais "mesas", que a ficha trata como
// parte da configuração de quem tem salão).
const ORDEM = [
  'conta', 'loja', 'loja2', 'primeiros_passos', 'horarios', 'zonas', 'motoboys', 'mesas', 'cardapio', 'pix', 'equipe',
]
// Etapas do catálogo que vêm depois da configuração: aceitas em --ate, sem semente.
const SEM_SEMENTE = [
  'canais', 'atendente', 'pedido_whatsapp', 'pedido_mao', 'pedido_plataforma', 'encomenda', 'pedido_problema',
  'cozinha', 'despacho', 'salao', 'estoque', 'clientes_fiado', 'promocoes', 'caixa', 'acerto_motoboy',
  'contas_pagar', 'fiscal', 'relatorios', 'multiloja', 'isolamento', 'celular', 'fim',
]

const R = (reais) => Math.round(reais * 100)
const TODOS_OS_DIAS = [0, 1, 2, 3, 4, 5, 6]
const SEG_A_SAB = [1, 2, 3, 4, 5, 6]

// ---------- dados das personas (fichas em docs/qa/personas/) ----------
const PERSONAS = {
  cida: {
    nome: 'Aparecida "Cida" Santos',
    local: 'cida', dominio: 'marmitariadacida.lab',
    conta: 'Marmitaria da Cida',
    lojas: [
      {
        chave: 'cida', nome: 'Marmitaria da Cida',
        endereco: { logradouro: 'Rua Mariana Sevilha', numero: '120', bairro: 'Vila Nova Cachoeirinha', cidade: 'São Paulo', uf: 'SP', cep: '02677000' },
        horarios: [{ dias: SEG_A_SAB, abre: '10:30', fecha: '14:30' }],
        zonas: [['Vila Nova Cachoeirinha', 4, 5], ['Limão', 6, 5], ['Casa Verde', 8, 5]],
        motoboys: [{ nome: 'Diego', telefone: '+5511987650001' }],
        mesas: null,
        pix: { tipo: 'telefone', chave: '+5511987650010', titular: 'Aparecida Santos', cidade: 'Sao Paulo' },
        cardapio: {
          grupos: [
            { nome: 'Mistura do dia', tipo: 'customizado', obrigatorio: true, min: 1, max: 1, opcoes: [['Frango assado', 0], ['Bife acebolado', 0], ['Linguiça', 0]] },
            { nome: 'Adicionais', tipo: 'adicional', obrigatorio: false, opcoes: [['Ovo frito', 3]] },
          ],
          categorias: [
            { nome: 'Marmitas', grupos: ['Mistura do dia', 'Adicionais'], itens: [['Marmita P', 18], ['Marmita G', 24]] },
            { nome: 'Bebidas', itens: [['Suco natural 500 ml', 8], ['Refrigerante lata', 6]] },
          ],
        },
      },
    ],
    equipe: [{ local: 'joana', nome: 'Joana Pereira', papel: 'atendente', lojas: ['cida'], aceitar: true }],
  },
  kenji: {
    nome: 'Kenji Moreira',
    local: 'kenji', dominio: 'grupokenji.lab',
    conta: 'Grupo Kenji',
    lojas: [
      {
        chave: 'sushi', nome: 'Kenji Sushi Bar',
        endereco: { logradouro: 'Rua dos Pinheiros', numero: '850', bairro: 'Pinheiros', cidade: 'São Paulo', uf: 'SP', cep: '05422001' },
        horarios: [{ dias: TODOS_OS_DIAS, abre: '18:00', fecha: '23:30' }],
        zonas: [['Pinheiros', 6, 5], ['Vila Madalena', 8, 6], ['Jardim Paulista', 12, 8]],
        motoboys: [{ nome: 'Rafa', telefone: '+5511987650002' }, { nome: 'Bruno', telefone: '+5511987650004', compartilhado: true }],
        mesas: 10,
        pix: { tipo: 'email', chave: 'financeiro.sushi@grupokenji.lab', titular: 'Kenji Sushi Bar', cidade: 'Sao Paulo' },
        cardapio: {
          grupos: [
            { nome: 'Arroz', tipo: 'customizado', obrigatorio: true, min: 1, max: 1, opcoes: [['Arroz normal', 0, true], ['Sem arroz', 4]] },
            { nome: 'Preferências do combinado', tipo: 'customizado', obrigatorio: false, opcoes: [['Sem cebolinha', 0]] },
          ],
          categorias: [
            { nome: 'Combinados e pratos', itens: [['Combinado 20 peças', 79, { excecoes: ['Preferências do combinado'] }], ['Hot roll 10 peças', 36], ['Missoshiru', 12]] },
            { nome: 'Temakis', grupos: ['Arroz'], itens: [['Temaki salmão', 32]] },
            { nome: 'Bebidas', itens: [['Coca-Cola lata', 7], ['Água', 5]] },
          ],
        },
      },
      {
        chave: 'vo', nome: 'Tempero da Vó Lurdes',
        endereco: { logradouro: 'Rua Harmonia', numero: '412', bairro: 'Vila Madalena', cidade: 'São Paulo', uf: 'SP', cep: '05435000' },
        horarios: [{ dias: TODOS_OS_DIAS, abre: '11:00', fecha: '15:00' }, { dias: TODOS_OS_DIAS, abre: '18:00', fecha: '22:00' }],
        zonas: [['Vila Madalena', 5, 4], ['Pinheiros', 7, 5], ['Sumaré', 9, 6]],
        motoboys: [{ nome: 'Thiago', telefone: '+5511987650003' }, { nome: 'Bruno', compartilhado: true }],
        mesas: 6,
        pix: { tipo: 'email', chave: 'financeiro.vo@grupokenji.lab', titular: 'Tempero da Vo Lurdes', cidade: 'Sao Paulo' },
        cardapio: {
          grupos: [
            { nome: 'Acompanhamento', tipo: 'customizado', obrigatorio: true, min: 1, max: 1, opcoes: [['Fritas', 0], ['Salada', 0]] },
          ],
          categorias: [
            { nome: 'Pratos', itens: [
              ['Feijoada individual', 49, { programacao: { janelas: [{ dias: [6], inicio: '00:00', fim: '24:00' }] } }],
              ['PF de bife', 34, { excecoes: ['Acompanhamento'] }],
              ['Escondidinho', 38],
            ] },
            { nome: 'Sobremesas', itens: [['Pudim', 14]] },
            { nome: 'Bebidas', itens: [['Coca-Cola lata', 7], ['Água', 5]] },
          ],
        },
      },
    ],
    equipe: [
      { local: 'larissa', nome: 'Larissa', papel: 'gerente', lojas: ['sushi'] },
      // Tânia é o financeiro nas duas lojas.
      { local: 'tania', nome: 'Tânia Ribeiro', papel: 'financeiro', lojas: ['sushi', 'vo'], aceitar: true },
    ],
  },
  patricia: {
    nome: 'Patrícia Rocha',
    local: 'patricia', dominio: 'fornadadoceria.lab',
    conta: 'Fornada Doceria & Café',
    lojas: [
      {
        chave: 'fornada', nome: 'Fornada Doceria & Café',
        endereco: { logradouro: 'Alameda dos Maracatins', numero: '300', bairro: 'Moema', cidade: 'São Paulo', uf: 'SP', cep: '04089000' },
        horarios: [{ dias: SEG_A_SAB, abre: '08:00', fecha: '19:00' }],
        zonas: [['Moema', 7, 0], ['Vila Olímpia', 10, 0], ['Campo Belo', 10, 0]],
        motoboys: [],
        mesas: 4,
        pix: { tipo: 'email', chave: 'pix@fornadadoceria.lab', titular: 'Patricia Rocha', cidade: 'Sao Paulo' },
        agendamento: { modo: '24h', antecedencia_min_horas: 48, sinal_percentual: 50 },
        cardapio: {
          grupos: [
            { nome: 'Tamanho do bolo', tipo: 'tamanho', obrigatorio: true, min: 1, max: 1, opcoes: [['1 kg', 120, true], ['2 kg', 220]] },
            { nome: 'Recheio', tipo: 'customizado', obrigatorio: true, min: 1, max: 1, opcoes: [['Brigadeiro', 0, true], ['Ninho com morango', 15], ['Doce de leite', 0]] },
          ],
          categorias: [
            { nome: 'Encomendas', grupos: [], itens: [
              ['Bolo de aniversário', 0, { excecoes: ['Tamanho do bolo', 'Recheio'] }],
              ['Kit festa 100 docinhos', 150],
            ] },
            { nome: 'Café e vitrine', itens: [['Fatia de bolo', 16], ['Brownie', 12], ['Cappuccino', 14], ['Pão de queijo', 6]] },
          ],
        },
      },
    ],
    equipe: [
      { local: 'atendente', nome: 'Atendente de balcão', papel: 'atendente', lojas: ['fornada'] },
      { local: 'marcos', nome: 'Marcos Lima', papel: 'gerente', lojas: ['fornada'], aceitar: true },
    ],
    pessoas: [{ nome: 'Confeiteira', cargo: 'Confeiteira' }, { nome: 'Atendente de balcão', cargo: 'Atendente' }],
  },
}

// ---------- utilitários ----------
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
// A api limita a taxa (429). A semente espera o tempo que a api manda (Retry-After) e tenta de novo,
// em vez de falhar no meio e deixar a persona sem dados. Só o 429 repete; outro status volta como veio.
const MAX_TENTATIVAS_429 = 8
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
export function esperaDoRetry(retryAfter, tentativa) {
  const seg = Number(retryAfter)
  const base = Number.isFinite(seg) && seg > 0 ? seg * 1000 : Math.min(2000 * 2 ** tentativa, 30000)
  return Math.min(base, 65000) + 250
}
async function http(url, { metodo = 'GET', token, loja, corpo } = {}) {
  for (let tentativa = 0; ; tentativa++) {
    const r = await fetch(url, {
      method: metodo,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(loja ? { 'x-loja-id': loja } : {}),
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    })
    if (r.status === 429 && tentativa < MAX_TENTATIVAS_429) {
      const ms = esperaDoRetry(r.headers.get('retry-after'), tentativa)
      console.log(`[semente] 429 em ${metodo} ${new URL(url).pathname}, espero ${Math.round(ms / 1000)}s (tentativa ${tentativa + 1}/${MAX_TENTATIVAS_429})`)
      await esperar(ms)
      continue
    }
    const t = await r.text()
    let j
    try { j = t ? JSON.parse(t) : null } catch { j = t }
    return { status: r.status, corpo: j }
  }
}
class Sessao {
  constructor(token, loja) { this.token = token; this.loja = loja }
  async chamar(metodo, caminho, corpo, { esperado = [200, 201, 204], loja = this.loja } = {}) {
    const r = await http(`${API}/v1${caminho}`, { metodo, token: this.token, loja, corpo })
    if (!esperado.includes(r.status)) throw new Error(`${metodo} ${caminho} -> HTTP ${r.status} ${JSON.stringify(r.corpo).slice(0, 300)}`)
    return r.corpo
  }
  get = (c, o) => this.chamar('GET', c, undefined, o)
  post = (c, b, o) => this.chamar('POST', c, b ?? {}, o)
  put = (c, b, o) => this.chamar('PUT', c, b, o)
  patch = (c, b, o) => this.chamar('PATCH', c, b, o)
  naLoja(loja) { return new Sessao(this.token, loja) }
}
async function entrarComGoogle(email, nome) {
  // Mesmo caminho do navegador: o seletor de conta local devolve um id_token falso ao app.
  const id_token = `${b64({ alg: 'none' })}.${b64({ email, name: nome })}.x`
  const r = await http(`${AUTH}/auth/v1/token?grant_type=id_token`, { metodo: 'POST', corpo: { provider: 'google', id_token } })
  if (r.status !== 200) throw new Error(`login de ${email} falhou: HTTP ${r.status} ${JSON.stringify(r.corpo)}`)
  return new Sessao(r.corpo.access_token)
}
async function sessaoOperadora() {
  const r = await http(`${AUTH}/laboratorio/sessao`, { metodo: 'POST', corpo: { user_id: OPERADORA_ID } })
  if (r.status !== 200) throw new Error(`sessão da operadora falhou: HTTP ${r.status}. Rode subir.sh antes.`)
  return new Sessao(r.corpo.access_token)
}
const log = (m) => console.log(`   ${m}`)

// ---------- etapas ----------
async function aprovarAcesso(email) {
  const op = await sessaoOperadora()
  let lista = await op.get('/acessos-login')
  let acesso = lista.find((a) => a.email === email)
  if (!acesso) acesso = await op.post('/acessos-login', { email, observacao: 'semente por etapa' })
  if (acesso.status !== 'ativo') acesso = await op.post(`/acessos-login/${acesso.id}/aprovar`)
  return acesso
}

async function semear(chavePersona, ate, { email, nome, trecho }) {
  const P = PERSONAS[chavePersona]
  const idx = ORDEM.indexOf(ate)
  const feitos = (etapa) => idx >= ORDEM.indexOf(etapa)
  const lojasDaPersona = P.lojas.slice(0, feitos('loja2') ? P.lojas.length : 1)

  console.log(`>> ${chavePersona}${trecho ? ` (trecho ${trecho})` : ''}: ${email}, até "${ate}"`)
  // conta: aprovação pela operadora, login e criar conta
  await aprovarAcesso(email)
  const dono = await entrarComGoogle(email, nome)
  const conta = await dono.post('/conta', { nome: P.conta }, { esperado: [200, 201] })
  log(`conta "${conta.nome}"`)
  if (!feitos('loja')) return

  // lojas
  const existentes = (await dono.get('/lojas')).itens
  const lojas = {}
  for (const def of lojasDaPersona) {
    let l = existentes.find((x) => x.nome === def.nome)
    if (!l) l = await dono.post('/lojas', { nome: def.nome, endereco: def.endereco }, { esperado: [201] })
    lojas[def.chave] = { id: l.id, def }
    log(`loja "${def.nome}" (${l.id})`)
  }

  for (const { id, def } of Object.values(lojas)) {
    const s = dono.naLoja(id)
    if (feitos('horarios')) await horarios(s, def)
    if (feitos('zonas')) await zonas(s, def)
  }
  if (feitos('motoboys')) await motoboys(dono, lojas)
  for (const { id, def } of Object.values(lojas)) {
    const s = dono.naLoja(id)
    if (feitos('mesas') && def.mesas) await mesas(s, def)
    if (feitos('cardapio')) await cardapio(s, def)
    if (feitos('pix')) await pix(s, def)
  }
  if (feitos('equipe')) await equipe(dono, P, lojas, trecho)
  console.log(`>> pronto: entre como ${email} (o navegador abre direto na tela da loja)`)
}

async function horarios(s, def) {
  const atuais = (await s.get('/disponibilidade/horarios')).itens
  let novos = 0
  for (const f of def.horarios) for (const dia of f.dias) {
    if (atuais.some((h) => h.dia_semana === dia && h.abre === f.abre && h.fecha === f.fecha)) continue
    await s.post('/disponibilidade/horarios', { dia_semana: dia, abre: f.abre, fecha: f.fecha })
    novos++
  }
  if (def.agendamento) await s.put('/disponibilidade/agendamento', def.agendamento)
  log(`${def.nome}: horários (${novos} faixas novas)`)
}

async function zonas(s, def) {
  const atuais = (await s.get('/zonas')).itens
  let novas = 0
  for (const [bairro, taxa, motoboy] of def.zonas) {
    if (atuais.some((z) => z.bairro === bairro)) continue
    await s.post('/zonas', { tipo: 'bairro', nome: bairro, bairro, taxa_cliente_centavos: R(taxa), valor_motoboy_centavos: R(motoboy) })
    novas++
  }
  log(`${def.nome}: zonas de entrega (${novas} novas)`)
}

async function motoboys(dono, lojas) {
  const compartilhados = []
  for (const { id, def } of Object.values(lojas)) {
    const s = dono.naLoja(id)
    const cargos = (await s.get('/pessoas/cargos')).itens
    const cargo = cargos.find((c) => c.chave === 'motoboy')
    if (!cargo) throw new Error('cargo "motoboy" não existe')
    const pessoas = (await s.get('/pessoas')).itens
    for (const m of def.motoboys) {
      if (m.compartilhado && !m.telefone) { compartilhados.push({ nome: m.nome, destino: id }); continue }
      if (pessoas.some((p) => p.nome === m.nome)) continue
      const p = await s.post('/pessoas', { nome: m.nome, cargo_id: cargo.id, telefone: m.telefone }, { esperado: [201] })
      await s.put(`/pessoas/${p.id}/entrega`, { veiculo: 'moto', regime_pagamento: 'por_entrega' })
      log(`${def.nome}: motoboy ${m.nome}`)
      if (m.compartilhado) compartilhados.push({ nome: m.nome, origem: id })
    }
  }
  // Bruno roda nas duas lojas: a mesma pessoa, uma linha por loja (decisão de produto da rodada 6).
  for (const c of compartilhados.filter((x) => x.destino)) {
    const origem = compartilhados.find((x) => x.origem && x.nome === c.nome)
    if (!origem) continue
    const s = dono.naLoja(origem.origem)
    const lista = await s.get('/motoboys-conta')
    const m = lista.itens.find((i) => i.nome === c.nome)
    if (!m || m.lojas.some((l) => l.loja_id === c.destino)) continue
    await s.post(`/motoboys-conta/${m.id}/lojas`, { loja_destino_id: c.destino })
    log(`motoboy ${c.nome} atende também a segunda loja`)
  }
}

async function mesas(s, def) {
  const atuais = (await s.get('/salao/mesas')).itens
  if (atuais.length) return log(`${def.nome}: mesas já existem (${atuais.length})`)
  await s.post('/salao/mesas/lote', { prefixo: 'Mesa', quantidade: def.mesas })
  log(`${def.nome}: ${def.mesas} mesas`)
}

async function cardapio(s, def) {
  // Retomável: uma execução que parou no meio deixa categoria sem item. Cria só o que falta.
  const atual = await s.get('/cardapio')
  const faltam = def.cardapio.categorias.some((cat) => {
    const ja = atual.categorias.find((x) => x.nome === cat.nome)
    return !ja || cat.itens.some(([n]) => !ja.itens.some((i) => i.nome === n))
  })
  if (!faltam) return log(`${def.nome}: cardápio já existe (${atual.categorias.length} categorias)`)
  const gruposExistentes = (await s.get('/cardapio/grupos')).grupos
  const idGrupo = {}
  for (const g of def.cardapio.grupos) {
    const ja = gruposExistentes.find((x) => x.nome === g.nome)
    const criado = ja ?? await s.post('/cardapio/grupos', {
      nome: g.nome, tipo: g.tipo, obrigatorio: g.obrigatorio,
      ...(g.min !== undefined ? { min_escolhas: g.min } : {}), max_escolhas: g.max ?? null,
      opcoes: g.opcoes.map(([n, preco, padrao]) => ({ nome: n, preco_centavos: R(preco), padrao: !!padrao })),
    }, { esperado: [201] })
    idGrupo[g.nome] = criado.id
  }
  let itens = 0
  for (const cat of def.cardapio.categorias) {
    const existente = atual.categorias.find((x) => x.nome === cat.nome)
    const c = existente ?? await s.post('/cardapio/categorias', { nome: cat.nome }, { esperado: [201] })
    if (!existente && cat.grupos?.length) await s.put(`/cardapio/categorias/${c.id}/grupos`, { grupos: cat.grupos.map((n, i) => ({ grupo_id: idGrupo[n], ordem: i })) })
    for (const [nomeItem, preco, extra] of cat.itens) {
      if (existente?.itens.some((i) => i.nome === nomeItem)) continue
      const item = await s.post('/cardapio/itens', {
        categoria_id: c.id, nome: nomeItem, preco_centavos: R(preco),
        // Preço 0 só passa com o preço vindo do grupo de tamanhos (regra da api desde a leva 10).
        ...(preco === 0 && extra?.excecoes?.length ? { preco_por_tamanho: true } : {}),
        ...(extra?.programacao ? { programacao: extra.programacao } : {}),
      }, { esperado: [201] })
      if (extra?.excecoes?.length) {
        await s.put(`/cardapio/itens/${item.id}/grupos`, { excecoes: extra.excecoes.map((n, i) => ({ grupo_id: idGrupo[n], incluir: true, ordem: i })) })
      }
      itens++
    }
  }
  log(`${def.nome}: cardápio (${def.cardapio.categorias.length} categorias, ${itens} itens, ${def.cardapio.grupos.length} grupos)`)
}

async function pix(s, def) {
  const atual = await s.get('/pagamentos/pix')
  if (atual.pix) return log(`${def.nome}: Pix já cadastrado`)
  await s.put('/pagamentos/pix', def.pix)
  log(`${def.nome}: Pix (${def.pix.tipo})`)
}

// O convidado já é membro de todas as lojas do convite? (rodar a semente de novo não duplica convite)
async function jaAceitou(email, nome, destinos) {
  await aprovarAcesso(email).catch(() => null)
  try {
    const convidado = await entrarComGoogle(email, nome)
    const visiveis = (await convidado.get('/lojas')).itens.map((l) => l.id)
    return destinos.every((d) => visiveis.includes(d.id))
  } catch {
    return false
  }
}

async function equipe(dono, P, lojas, trecho) {
  const sufixo = trecho ? `-t${trecho}` : ''
  for (const m of P.equipe) {
    const emailConvidado = `${m.local}${sufixo}@${P.dominio}`
    const destinos = m.lojas.map((c) => lojas[c]).filter(Boolean)
    // Quem tem `aceitar` entra já com o convite aceito: a persona de equipe abre o painel direto.
    if (m.aceitar && await jaAceitou(emailConvidado, m.nome, destinos)) { log(`${emailConvidado} já é membro (${m.papel})`); continue }
    const tokens = []
    for (const d of destinos) {
      const s = dono.naLoja(d.id)
      const ja = (await s.get('/conta/convites')).convites.find((c) => c.email === emailConvidado && c.loja_id === d.id)
      if (ja) { log(`convite de ${emailConvidado} já existe`); continue }
      await aprovarAcesso(emailConvidado).catch(() => null)
      const c = await s.post('/conta/convites', { papel: m.papel, loja_destino_id: d.id, email: emailConvidado }, { esperado: [201] })
      // Como se o dono mandasse o link pelo WhatsApp: a persona do convidado lê desta caixa postal.
      const dir = join(ESTADO, 'caixa-postal')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, `${m.local}${sufixo}.txt`), `${c.link}\n`)
      log(`convite de ${m.nome} (${m.papel}) para ${emailConvidado}; link em caixa-postal/${m.local}${sufixo}.txt`)
      tokens.push(c.link.split('/convite/')[1])
    }
    if (m.aceitar && tokens.length) {
      // Um aceite leva todos os convites pendentes do e-mail (um por loja).
      const convidado = await entrarComGoogle(emailConvidado, m.nome)
      const r = await convidado.post('/conta/convites/aceitar', { token: tokens[0] })
      log(`${m.nome} aceitou o convite (${r.papel}); entre como ${emailConvidado}`)
    }
  }
  if (P.pessoas) {
    for (const d of Object.values(lojas)) {
      const s = dono.naLoja(d.id)
      const cargos = (await s.get('/pessoas/cargos')).itens
      const pessoas = (await s.get('/pessoas')).itens
      for (const p of P.pessoas) {
        if (pessoas.some((x) => x.nome === p.nome)) continue
        const cargo = cargos.find((c) => c.nome === p.cargo) ?? await s.post('/pessoas/cargos', { nome: p.cargo }, { esperado: [201] })
        await s.post('/pessoas', { nome: p.nome, cargo_id: cargo.id }, { esperado: [201] })
        log(`${d.def.nome}: pessoa da equipe ${p.nome}`)
      }
    }
  }
}

// ---------- admin da plataforma e outros papéis do console ----------
// Helena é a admin (persona). Os outros usuários servem à fase "papéis do console" da trilha dela.
const CONSOLE = [
  { local: 'helena', nome: 'Helena Duarte', papel: 'admin' },
  { local: 'suporte', nome: 'Sofia Suporte', papel: 'suporte' },
  { local: 'financeiro', nome: 'Fábio Financeiro', papel: 'financeiro' },
  { local: 'operador', nome: 'Olívia Operadora', papel: 'operador' },
  { local: 'convidado', nome: 'Caio Convidado', papel: 'convidado' },
]

function idDoToken(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).sub
}

async function semearConsole() {
  console.log('>> console da plataforma: admin e os outros papéis')
  const op = await sessaoOperadora()
  const existentes = (await op.get('/plataforma-usuarios/operadores')).itens
  for (const u of CONSOLE) {
    const email = `${u.local}@whaviso.lab`
    await aprovarAcesso(email)
    // O login cria o usuário no auth local; o admin da plataforma o vincula à equipe pelo e-mail.
    const sessao = await entrarComGoogle(email, u.nome)
    const userId = idDoToken(sessao.token)
    const ja = existentes.find((o) => o.user_id === userId)
    if (ja) { log(`${email} já está na equipe (${ja.papel})`); continue }
    await op.post('/plataforma-usuarios/operadores', { email, nome: u.nome, papel: u.papel }, { esperado: [200, 201] })
    log(`${email}: ${u.papel}`)
  }
  console.log('>> pronto: entre como helena@whaviso.lab (admin)')
}

// ---------- linha de comando ----------
const args = process.argv.slice(2)
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const uso = `uso: node scripts/personas/semente_etapa.mjs <cida|kenji|patricia> --ate <etapa> [--trecho <n>] [--email <e-mail>] [--nome "<nome>"]
     node scripts/personas/semente_etapa.mjs admin        # admin da plataforma (Helena) e os outros papéis do console
     node scripts/personas/semente_etapa.mjs etapas`

if (!args[0] || args[0] === 'ajuda' || args[0] === '--help') { console.log(uso); process.exit(0) }
if (args[0] === 'etapas') {
  console.log(`Etapas com semente, em ordem: ${ORDEM.join(', ')}\nEtapas seguintes (aceitas em --ate, sem semente): ${SEM_SEMENTE.join(', ')}`)
  process.exit(0)
}
const chave = args[0]
if (chave === 'admin' || chave === 'helena') {
  try { await semearConsole() } catch (e) { console.error(`!! falhou: ${e.message}`); process.exit(1) }
  process.exit(0)
}
if (chave === 'diego') {
  console.log('Diego é motoboy: não tem login nem convite. Rode "cida --ate motoboys" para cadastrar o Diego na loja e abra o navegador com diego@marmitariadacida.lab só para conferir que o acesso é barrado.')
  process.exit(0)
}
if (!PERSONAS[chave]) { console.error(`persona desconhecida: ${chave}\n${uso}`); process.exit(1) }
const ate = opt('ate')
if (!ate) { console.error(`falta --ate <etapa>\n${uso}`); process.exit(1) }
// Etapa depois da configuração: semeia a configuração inteira.
const ateEfetivo = SEM_SEMENTE.includes(ate) ? 'equipe' : ate
if (!ORDEM.includes(ateEfetivo)) { console.error(`etapa desconhecida: ${ate}. Rode: etapas`); process.exit(1) }
const trecho = opt('trecho')
const Pf = PERSONAS[chave]
const email = opt('email') ?? `${Pf.local}${trecho ? `-t${trecho}` : ''}@${Pf.dominio}`
try {
  await semear(chave, ateEfetivo, { email, nome: opt('nome') ?? Pf.nome, trecho })
} catch (e) {
  console.error(`!! falhou: ${e.message}`)
  process.exit(1)
}
