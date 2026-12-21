// Logica pura do editor da semana de horarios: rascunho por dia, conferencia de
// sobreposicao antes de enviar e plano de gravacao (o que criar, mudar e desativar).
// A api continua como guarda final; aqui so evitamos o erro depois do clique.
import { ORDEM_DIAS, sugerirProximaFaixa } from './estados'

export interface FaixaRascunho {
  /** Id da faixa no servidor; ausente na faixa nova. */
  id?: string
  abre: string
  fecha: string
}

export type SemanaRascunho = Record<number, FaixaRascunho[]>

export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

function minutos(hhmm: string): number {
  const [h = 0, m = 0] = hhmm.split(':').map(Number)
  return h * 60 + m
}

// Faixa com fecha <= abre cruza a meia-noite: mesma regra da api.
function intervalo(abre: string, fecha: string): [number, number] {
  const a = minutos(abre)
  const c = minutos(fecha)
  return [a, c <= a ? c + 1440 : c]
}

export function faixasSobrepoem(a: FaixaRascunho, b: FaixaRascunho): boolean {
  const [a1, c1] = intervalo(a.abre, a.fecha)
  const [a2, c2] = intervalo(b.abre, b.fecha)
  const bate = (x1: number, y1: number, x2: number, y2: number) => x1 < y2 && x2 < y1
  return bate(a1, c1, a2, c2) || bate(a1, c1, a2 - 1440, c2 - 1440) || bate(a1 - 1440, c1 - 1440, a2, c2)
}

/** Primeiro erro da semana em português, ou null quando dá para gravar. Chave: o dia com problema. */
export function errosDaSemana(semana: SemanaRascunho): Record<number, string> {
  const erros: Record<number, string> = {}
  for (const dia of ORDEM_DIAS) {
    const faixas = semana[dia] ?? []
    if (faixas.some((f) => !HHMM.test(f.abre) || !HHMM.test(f.fecha))) {
      erros[dia] = 'Informe o horário de abertura e de fechamento.'
    } else if (faixas.some((f) => f.abre === f.fecha)) {
      erros[dia] = 'Abre e fecha não podem ser iguais.'
    } else if (faixas.some((f, i) => faixas.slice(i + 1).some((g) => faixasSobrepoem(f, g)))) {
      erros[dia] = 'Esse horário se sobrepõe a outro período do mesmo dia. Ajuste os horários para não coincidirem.'
    }
  }
  return erros
}

interface FaixaServidor {
  id: string
  dia_semana: number
  abre: string
  fecha: string
  ativo: boolean
}

/** Rascunho inicial: as faixas ativas do servidor. */
export function semanaDoServidor(itens: readonly FaixaServidor[]): SemanaRascunho {
  const semana: SemanaRascunho = {}
  for (const dia of ORDEM_DIAS) {
    semana[dia] = itens
      .filter((h) => h.dia_semana === dia && h.ativo)
      .sort((a, b) => a.abre.localeCompare(b.abre))
      .map((h) => ({ id: h.id, abre: h.abre, fecha: h.fecha }))
  }
  return semana
}

/** Sugestão da loja nova: segunda a sábado, 09:00 às 18:00, domingo fechado. O dono confirma ao salvar. */
export function semanaSugerida(): SemanaRascunho {
  const semana: SemanaRascunho = {}
  for (const dia of ORDEM_DIAS) {
    semana[dia] = dia === 0 ? [] : [{ ...sugerirProximaFaixa([]) }]
  }
  return semana
}

export function nenhumaFaixaAtiva(itens: readonly FaixaServidor[]): boolean {
  return !itens.some((h) => h.ativo)
}

export interface PlanoGravacao {
  desativar: string[]
  mudar: Array<{ id: string; abre: string; fecha: string }>
  criar: Array<{ dia_semana: number; abre: string; fecha: string }>
}

/** Diferença entre o rascunho e o servidor. A ordem de uso é desativar, mudar, criar (libera espaço antes de ocupar). */
export function planoDeGravacao(itens: readonly FaixaServidor[], semana: SemanaRascunho): PlanoGravacao {
  const plano: PlanoGravacao = { desativar: [], mudar: [], criar: [] }
  const mantidos = new Set<string>()
  for (const dia of ORDEM_DIAS) {
    for (const f of semana[dia] ?? []) {
      if (!f.id) {
        plano.criar.push({ dia_semana: dia, abre: f.abre, fecha: f.fecha })
        continue
      }
      mantidos.add(f.id)
      const atual = itens.find((h) => h.id === f.id)
      if (atual && (atual.abre !== f.abre || atual.fecha !== f.fecha)) {
        plano.mudar.push({ id: f.id, abre: f.abre, fecha: f.fecha })
      }
    }
  }
  for (const h of itens) if (h.ativo && !mantidos.has(h.id)) plano.desativar.push(h.id)
  return plano
}

export function planoVazio(p: PlanoGravacao): boolean {
  return p.desativar.length === 0 && p.mudar.length === 0 && p.criar.length === 0
}
