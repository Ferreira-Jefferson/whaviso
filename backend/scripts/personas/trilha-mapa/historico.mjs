// Funções do histórico dos itens da trilha (docs/qa/personas/trilha/*.json).
// Cada item guarda `historico`: lista do mais novo ao mais antigo, uma entrada por rodada ou leva.
//   { quando: "Rodada 8" | "Leva 10" | "Decisão", data: "16/12/2026", tipo, veredito?, texto, commit? }
// tipo: "achado" (problema visto), "correcao" (leva que mexeu no código), "verificacao" (laboratório
// conferiu), "decisao" (escolha de produto) ou "registro" (texto antigo, sem cabeçalho).
// Uso numa rodada nova: registrarNaEtapa(persona, etapaId, item, { quando: "Rodada 9", data, tipo: "verificacao", veredito, texto }).
// registrarNaEtapa e marcarRodada recusam etapa de fase bloqueada (fases.mjs).
import { exigirLiberada } from './fases.mjs'

// Converte a `nota` antiga (rodadas empilhadas com "Antes:") em entradas do histórico.
export function notaParaHistorico(nota, item = {}) {
  const partes = String(nota || '').split(/\s*\bAntes:\s*/).map((s) => s.trim()).filter(Boolean)
  return partes.map((s, i) => {
    const e = { quando: '', data: '', tipo: 'registro', texto: s }
    let m = s.match(/^(Rodada \d+|Leva \d+)(?:,[^(:]*)?\s*\((\d\d\/\d\d\/\d{4})\):\s*/)
    if (m) {
      e.quando = m[1]; e.data = m[2]; s = s.slice(m[0].length)
      if (m[1].startsWith('Leva')) e.tipo = 'correcao'
      else {
        const v = s.match(/^(verificado|reaberto|so_producao|bloqueado):\s*/)
        const a = s.match(/^(achado novo|ponto com problema)\.\s*(Passos:\s*)?/)
        if (v) { e.tipo = 'verificacao'; e.veredito = v[1]; s = s.slice(v[0].length) }
        else if (a) { e.tipo = 'achado'; s = (a[2] ? 'Passos: ' : '') + s.slice(a[0].length) }
        else e.tipo = 'verificacao'
      }
    } else if ((m = s.match(/^Decisão de (\d\d\/\d\d\/\d{4}):\s*/))) {
      e.quando = 'Decisão'; e.data = m[1]; e.tipo = 'decisao'; s = s.slice(m[0].length)
    } else if ((m = s.match(/^(?:Conferência r|Rodada )(\d+)(?: e r?\d+)?:\s*/))) {
      e.quando = 'Rodada ' + m[1]; e.tipo = 'verificacao'; s = s.slice(m[0].length)
    } else if (i === partes.length - 1) {
      e.quando = item.rodada ? 'Rodada ' + item.rodada : ''; e.tipo = 'achado'
    }
    e.texto = s
    if (e.tipo === 'correcao' && item.correcao && i === partes.findIndex((p) => /^Leva/.test(p))) e.commit = item.correcao
    for (const k of Object.keys(e)) if (e[k] === '') delete e[k]
    return e
  })
}

// Põe a entrada nova no topo do histórico do item.
export function registrar(item, entrada) {
  item.historico = [entrada, ...(item.historico || [])]
  return item
}

// Registro com a trava de fase: a verificação só entra numa etapa da fase aberta ou de fase já
// fechada (regressão). Etapa de fase bloqueada recusa. Ver fases.mjs.
//   persona: o JSON da trilha; etapaId: id da etapa; item: o item da etapa (ou null).
export function registrarNaEtapa(persona, etapaId, item, entrada) {
  exigirLiberada(persona, etapaId)
  return item ? registrar(item, entrada) : null
}

// Anota que a rodada passou pela etapa. Recusa etapa de fase bloqueada.
export function marcarRodada(persona, etapaId, rodada) {
  exigirLiberada(persona, etapaId)
  const e = persona.estacoes.find((x) => x.id === etapaId)
  if (!(e.rodadas || []).map(Number).includes(rodada)) e.rodadas = [...(e.rodadas || []), rodada].sort((a, b) => a - b)
  return e
}
