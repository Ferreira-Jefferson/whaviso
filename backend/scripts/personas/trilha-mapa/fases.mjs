// Regra das fases da trilha das personas (docs/qa/personas/trilha/*.json).
//
// Cada persona percorre as fases em ordem: 1 configuração, 2 operação do dia, 3 fechamento.
// A fase N só abre quando a fase N-1 da MESMA persona fechou: todas as etapas verdes e o
// fechamento gravado em `fases_fechadas` ({ "1": 9 } = a fase 1 fechou na rodada 9).
// Motivo: a persona não chega à operação do dia sem ter configurado a loja. Um verde da fase 2
// conferido com a fase 1 aberta não vale: ao abrir a fase, a rodada percorre a fase de novo.
//
// CLI (da raiz do repo):
//   node backend/scripts/personas/trilha-mapa/fases.mjs                 estado de cada persona
//   node backend/scripts/personas/trilha-mapa/fases.mjs <persona>       etapas da fase aberta e o que falta
//   node backend/scripts/personas/trilha-mapa/fases.mjs fechar <persona> <fase> --rodada <n>
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
export const PASTA_TRILHA = join(resolve(aqui, '../../../..'), 'docs/qa/personas/trilha')
export const ORDEM = ['cida', 'kenji', 'patricia', 'marcos', 'joana', 'tania', 'diego', 'helena']
export const FASES = [1, 2, 3]

// Fase de cada etapa dos donos. As etapas da equipe e do admin trazem o campo `fase`.
const FASE_DONO = {
  1: ['conta', 'loja', 'loja2', 'primeiros_passos', 'horarios', 'zonas', 'motoboys', 'cardapio', 'pix', 'equipe', 'canais'],
  2: ['atendente', 'pedido_whatsapp', 'pedido_mao', 'pedido_plataforma', 'encomenda', 'pedido_problema', 'cozinha', 'despacho', 'salao', 'estoque', 'clientes_fiado', 'promocoes'],
  3: ['caixa', 'acerto_motoboy', 'contas_pagar', 'fiscal', 'relatorios', 'multiloja', 'isolamento', 'celular', 'fim'],
}

export function faseDe(etapa) {
  if (etapa.fase) return Number(etapa.fase)
  for (const f of FASES) if (FASE_DONO[f].includes(etapa.id)) return f
  throw new Error(`etapa sem fase: ${etapa.id}`)
}

const ultimaRodada = (e) => Math.max(0, ...(e.rodadas || []).map(Number))

// Cor da etapa sozinha, sem olhar as fases (a regra antiga do mapa).
export function corBase(e) {
  const it = e.itens || []
  if (!(e.rodadas || []).length && !it.length) return 'cinza'
  if (it.some((i) => i.estado === 'aberto' || i.estado === 'parcial')) return 'vermelho'
  if (it.some((i) => i.estado === 'corrigido' || i.estado === 'decisao') || (e.nao_testado || []).length) return 'amarelo'
  if (!(e.rodadas || []).length) return 'cinza'
  return 'verde'
}

// Estado de cada etapa com a trava de fase.
// Devolve { faseAberta, fases: {1: {...}}, etapas: Map(id -> { fase, cor, motivo }) }.
//   faseAberta: a fase em que a persona trabalha agora (4 = as 3 fecharam).
//   cor: verde | amarelo | vermelho | cinza | bloqueada.
export function estadoDaPersona(p) {
  const fechadas = p.fases_fechadas || {}
  const etapas = new Map()
  const fases = {}
  let faseAberta = null
  for (const f of FASES) {
    const lista = p.estacoes.filter((e) => faseDe(e) === f)
    const fechouAnterior = f === 1 ? 0 : fechadas[f - 1]
    const bloqueada = faseAberta !== null
    for (const e of lista) {
      let cor = corBase(e)
      let motivo = ''
      if (bloqueada) {
        cor = 'bloqueada'
        motivo = `Aguarda a fase ${faseAberta} fechar.`
      } else if (cor === 'verde' && f > 1 && ultimaRodada(e) < fechouAnterior) {
        // Verde conferido antes de a fase anterior fechar: precisa passar de novo.
        cor = 'amarelo'
        motivo = `Verde de antes de a fase ${f - 1} fechar (rodada ${fechouAnterior}). Percorrer de novo.`
      }
      etapas.set(e.id, { fase: f, cor, motivo })
    }
    const todasVerdes = lista.every((e) => etapas.get(e.id).cor === 'verde')
    const fechada = !bloqueada && todasVerdes && Boolean(fechadas[f])
    fases[f] = { etapas: lista.map((e) => e.id), todasVerdes: !bloqueada && todasVerdes, fechada, rodada: fechadas[f] || null }
    if (faseAberta === null && !fechada) faseAberta = f
  }
  return { faseAberta: faseAberta ?? 4, fases, etapas }
}

// Recusa trabalho de verificação numa etapa de fase bloqueada.
export function exigirLiberada(p, etapaId) {
  const est = estadoDaPersona(p)
  const e = est.etapas.get(etapaId)
  if (!e) throw new Error(`${p.persona}: etapa ${etapaId} não existe na trilha`)
  if (e.cor === 'bloqueada') {
    throw new Error(`${p.persona}: a etapa ${etapaId} é da fase ${e.fase}, e a fase ${est.faseAberta} ainda não fechou. Feche a fase ${est.faseAberta} antes.`)
  }
  return e
}

// Grava o fechamento da fase. Exige: fases anteriores fechadas, todas as etapas verdes e
// todas percorridas na rodada do fechamento (a rodada passou pela fase inteira).
export function fecharFase(p, fase, rodada) {
  const est = estadoDaPersona(p)
  if (fase !== est.faseAberta) throw new Error(`${p.persona}: a fase aberta é a ${est.faseAberta}, não a ${fase}`)
  const pendentes = est.fases[fase].etapas.filter((id) => est.etapas.get(id).cor !== 'verde')
  if (pendentes.length) throw new Error(`${p.persona}: fase ${fase} com etapas fora do verde: ${pendentes.join(', ')}`)
  const semRodada = p.estacoes.filter((e) => faseDe(e) === fase && !(e.rodadas || []).map(Number).includes(rodada)).map((e) => e.id)
  if (semRodada.length) throw new Error(`${p.persona}: a rodada ${rodada} não passou por: ${semRodada.join(', ')}`)
  p.fases_fechadas = { ...(p.fases_fechadas || {}), [fase]: rodada }
  return p
}

export function lerPersona(nome) {
  return JSON.parse(readFileSync(join(PASTA_TRILHA, `${nome}.json`), 'utf8'))
}
export function gravarPersona(p) {
  writeFileSync(join(PASTA_TRILHA, `${p.persona}.json`), JSON.stringify(p, null, 2) + '\n')
}

const SIGLA = { verde: 'verde', amarelo: 'AMARELO', vermelho: 'VERMELHO', cinza: 'cinza', bloqueada: 'bloq' }

function relatorio(p, detalhe) {
  const est = estadoDaPersona(p)
  const linhas = [`${p.persona}: fase aberta ${est.faseAberta > 3 ? 'nenhuma (ciclo completo)' : est.faseAberta}`]
  for (const f of FASES) {
    const info = est.fases[f]
    const rot = info.fechada ? `fechada na rodada ${info.rodada}` : f === est.faseAberta ? 'ABERTA' : f < est.faseAberta ? '' : 'bloqueada'
    linhas.push(`  fase ${f} (${rot}): ` + info.etapas.map((id) => `${id}=${SIGLA[est.etapas.get(id).cor]}`).join(' '))
  }
  if (detalhe && est.faseAberta <= 3) {
    linhas.push('  falta na fase aberta:')
    for (const e of p.estacoes.filter((x) => faseDe(x) === est.faseAberta)) {
      const s = est.etapas.get(e.id)
      const vivos = (e.itens || []).filter((i) => ['aberto', 'parcial', 'decisao', 'corrigido'].includes(i.estado))
      const nt = e.nao_testado || []
      if (s.cor === 'verde' && !vivos.length && !nt.length) continue
      linhas.push(`    ${e.id} (${s.cor})${s.motivo ? ': ' + s.motivo : ''}`)
      for (const i of vivos) linhas.push(`      - ${i.id} [${i.estado}] ${i.titulo}`)
      for (const t of nt) linhas.push(`      - falta verificar: ${t}`)
    }
  }
  return linhas.join('\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...resto] = process.argv.slice(2)
  if (cmd === 'fechar') {
    const [nome, fase] = resto
    const i = resto.indexOf('--rodada')
    const rodada = Number(resto[i + 1])
    if (!nome || !fase || i < 0 || !rodada) throw new Error('uso: fases.mjs fechar <persona> <fase> --rodada <n>')
    const p = fecharFase(lerPersona(nome), Number(fase), rodada)
    gravarPersona(p)
    console.log(`${nome}: fase ${fase} fechada na rodada ${rodada}`)
    console.log(relatorio(p, false))
  } else if (cmd) {
    console.log(relatorio(lerPersona(cmd), true))
  } else {
    for (const nome of ORDEM) if (existsSync(join(PASTA_TRILHA, `${nome}.json`))) console.log(relatorio(lerPersona(nome), false))
  }
}
