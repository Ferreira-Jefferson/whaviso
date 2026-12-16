// Encomenda pelo WhatsApp: leitura da data e do horário que o cliente digita e a mesma regra de
// antecedência da api (`pedidos/service.ts`, validarEncomenda). Funções puras, em America/Sao_Paulo.
import { instanteNoSegundoSp, hojeSp, TZ } from '@whaviso/shared/datas'

/** Encomenda em até 30 dias, como na api. */
export const MAX_DIAS_ENCOMENDA = 30

export type LeituraQuando =
  | { ok: true; quando: Date }
  | { ok: false; motivo: 'sem_data' | 'sem_hora' | 'invalida' }

const semAcento = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function somarDias(dataIso: string, dias: number): string {
  const [a, m, d] = dataIso.split('-').map(Number)
  return new Date(Date.UTC(a!, m! - 1, d! + dias)).toISOString().slice(0, 10)
}

function dataValida(a: number, m: number, d: number): boolean {
  const t = new Date(Date.UTC(a, m - 1, d))
  return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

/**
 * Lê "20/12 às 15h", "amanhã 9:30", "depois de amanhã 14h", "05/01/2027 10h".
 * Sem ano, vale o ano corrente, ou o próximo se a data já passou. A hora é obrigatória.
 */
export function lerQuando(entrada: string, agora: Date): LeituraQuando {
  let t = semAcento(entrada).trim()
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
  } else if (/depois de amanha/.test(t)) {
    dia = somarDias(hoje, 2)
    t = t.replace(/depois de amanha/, ' ')
  } else if (/amanha/.test(t)) {
    dia = somarDias(hoje, 1)
    t = t.replace(/amanha/, ' ')
  } else if (/\bhoje\b/.test(t)) {
    dia = hoje
    t = t.replace(/\bhoje\b/, ' ')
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

export type AvaliacaoQuando =
  | { ok: true }
  | { ok: false; motivo: 'passado' }
  | { ok: false; motivo: 'distante' }
  | { ok: false; motivo: 'antecedencia'; primeira: Date }

/**
 * Mesma regra da api: o horário precisa ser futuro, em até 30 dias e respeitar a antecedência
 * mínima da loja. Na recusa por antecedência, devolve a primeira hora cheia possível.
 */
export function avaliarQuando(quando: Date, agora: Date, antecedenciaHoras: number | null): AvaliacaoQuando {
  const t = quando.getTime()
  const n = agora.getTime()
  if (t <= n) return { ok: false, motivo: 'passado' }
  if (t > n + MAX_DIAS_ENCOMENDA * 86_400_000) return { ok: false, motivo: 'distante' }
  if (antecedenciaHoras != null && antecedenciaHoras > 0 && t < n + antecedenciaHoras * 3_600_000) {
    const minimo = n + antecedenciaHoras * 3_600_000
    const primeira = new Date(Math.ceil(minimo / 3_600_000) * 3_600_000)
    return { ok: false, motivo: 'antecedencia', primeira }
  }
  return { ok: true }
}

/** Texto de antecedência para o cliente: "48 horas" ou "2 dias". */
export function textoAntecedencia(horas: number): string {
  return horas >= 24 && horas % 24 === 0 ? `${horas / 24} ${horas === 24 ? 'dia' : 'dias'}` : `${horas} ${horas === 1 ? 'hora' : 'horas'}`
}
