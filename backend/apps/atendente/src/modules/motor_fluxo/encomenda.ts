// Encomenda pelo WhatsApp: leitura da data e do horário que o cliente digita. A regra de antecedência
// vive em @whaviso/shared/encomenda (a api usa a mesma). Funções puras, em America/Sao_Paulo.
import { semAcentos } from '@whaviso/shared/texto'
import { instanteNoSegundoSp, hojeSp, TZ } from '@whaviso/shared/datas'

export type LeituraQuando =
  | { ok: true; quando: Date }
  | { ok: false; motivo: 'sem_data' | 'sem_hora' | 'invalida' }

function somarDias(dataIso: string, dias: number): string {
  const [a, m, d] = dataIso.split('-').map(Number)
  return new Date(Date.UTC(a!, m! - 1, d! + dias)).toISOString().slice(0, 10)
}

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']
const NOMES_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const RE_MES = new RegExp(`(\\d{1,2})\\s*(?:de\\s+)?(${[...MESES, ...MESES_CURTOS].join('|')})\\b(?:\\s*(?:de\\s+)?(\\d{4}))?`)
const RE_SEMANA = new RegExp(`\\b(${SEMANA.join('|')})(?:\\s*-?\\s*feira)?\\b(?:\\s+que\\s+vem)?`)

/** Dia da semana (0 = domingo) de uma data 'YYYY-MM-DD'. */
function diaDaSemana(dataIso: string): number {
  const [a, m, d] = dataIso.split('-').map(Number)
  return new Date(Date.UTC(a!, m! - 1, d!)).getUTCDay()
}

function dataValida(a: number, m: number, d: number): boolean {
  const t = new Date(Date.UTC(a, m - 1, d))
  return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

/**
 * Lê "20/12 às 15h", "amanhã 9:30", "depois de amanhã 14h", "05/01/2027 10h", "sábado às 15h",
 * "26 de dezembro às 15h". Sem ano, vale o ano corrente, ou o próximo se a data já passou.
 * Dia da semana vale para a próxima ocorrência (nunca hoje). A hora é obrigatória.
 */
export function lerQuando(entrada: string, agora: Date): LeituraQuando {
  let t = semAcentos(entrada).trim()
  const hoje = hojeSp(agora)
  let dia: string | null = null

  const data = /(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}|\d{2}))?/.exec(t)
  if (data) {
    const d = Number(data[1])
    const m = Number(data[2])
    const anoAtual = Number(hoje.slice(0, 4))
    let a = data[3] ? Number(data[3]) : anoAtual
    if (a < 100) a += 2000
    if (!dataValida(a, m, d)) return { ok: false, motivo: 'invalida' }
    dia = `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    if (!data[3] && dia < hoje) {
      const prox = `${a + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      if (dataValida(a + 1, m, d)) dia = prox
    }
    t = t.replace(data[0], ' ')
  } else if (RE_MES.test(t)) {
    const mm = RE_MES.exec(t)!
    const d = Number(mm[1])
    const nome = mm[2]!
    const m = (MESES.indexOf(nome) >= 0 ? MESES.indexOf(nome) : MESES_CURTOS.indexOf(nome)) + 1
    const anoAtual = Number(hoje.slice(0, 4))
    const a = mm[3] ? Number(mm[3]) : anoAtual
    if (!dataValida(a, m, d)) return { ok: false, motivo: 'invalida' }
    dia = `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    if (!mm[3] && dia < hoje && dataValida(a + 1, m, d)) dia = `${a + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    t = t.replace(mm[0], ' ')
  } else if (/depois de amanha/.test(t)) {
    dia = somarDias(hoje, 2)
    t = t.replace(/depois de amanha/, ' ')
  } else if (/amanha/.test(t)) {
    dia = somarDias(hoje, 1)
    t = t.replace(/amanha/, ' ')
  } else if (/\bhoje\b/.test(t)) {
    dia = hoje
    t = t.replace(/\bhoje\b/, ' ')
  } else if (RE_SEMANA.test(t)) {
    const sm = RE_SEMANA.exec(t)!
    const alvo = SEMANA.indexOf(sm[1]!)
    const falta = ((alvo - diaDaSemana(hoje) + 7) % 7) || 7
    dia = somarDias(hoje, falta)
    t = t.replace(sm[0], ' ')
  }

  const hora = /(\d{1,2})\s*(?::|h|hs|horas?)\s*(\d{2})?/.exec(t) ?? /\bas\s+(\d{1,2})\b()/.exec(t)
  if (!dia) return { ok: false, motivo: 'sem_data' }
  if (!hora) return { ok: false, motivo: 'sem_hora' }
  const h = Number(hora[1])
  const min = hora[2] ? Number(hora[2]) : 0
  if (h > 23 || min > 59) return { ok: false, motivo: 'invalida' }
  return { ok: true, quando: instanteNoSegundoSp(dia, h * 3600 + min * 60) }
}

const fmtDia = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' })
const fmtHora = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** "20/12 às 15h" ou "20/12 às 15h30". */
export function formatarQuando(d: Date): string {
  const [h, m] = fmtHora.format(d).split(':')
  return `${fmtDia.format(d)} às ${Number(h)}h${m === '00' ? '' : m}`
}

/** "sábado, 26/12 às 15h": a data com o dia da semana, para o cliente conferir. */
export function formatarQuandoComDia(d: Date): string {
  const dia = diaDaSemana(new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d))
  return `${NOMES_SEMANA[dia]}, ${formatarQuando(d)}`
}
