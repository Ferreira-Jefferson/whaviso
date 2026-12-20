// Rotulos e situacao de exibicao das promocoes. A situacao e so ROTULO de lista (derivada dos campos
// que o backend devolve); quem decide se um cupom vale e o backend em /validar e /aplicar.
import { diaSaoPaulo, formatarHora } from '@/shared/format'
import type { Promocao, PromocaoMotivo, PromocaoTipo } from './api'

export const TIPOS: ReadonlyArray<PromocaoTipo> = ['cupom_percentual', 'cupom_fixo', 'combo']

export const ROTULO_TIPO: Record<PromocaoTipo, string> = {
  cupom_percentual: 'Cupom percentual',
  cupom_fixo: 'Cupom de valor fixo',
  combo: 'Combo',
}

export const ROTULO_MOTIVO: Record<PromocaoMotivo, string> = {
  cupom_inexistente: 'Esse código não existe.',
  cupom_inativo: 'O cupom está desligado.',
  cupom_nao_iniciado: 'O cupom ainda não começou a valer.',
  cupom_expirado: 'O cupom já expirou.',
  cupom_esgotado: 'O limite total de usos do cupom foi atingido.',
  cupom_cliente_esgotado: 'Este cliente já usou o cupom o máximo de vezes.',
  pedido_abaixo_minimo: 'O pedido está abaixo do valor mínimo do cupom.',
  combo_incompleto: 'O pedido não tem todos os itens do combo.',
  cupom_fora_do_dia: 'A promoção não vale neste dia da semana.',
}

export type Situacao = 'vigente' | 'agendada' | 'expirada' | 'esgotada' | 'desligada'

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  vigente: 'Vigente',
  agendada: 'Agendada',
  expirada: 'Expirada',
  esgotada: 'Esgotada',
  desligada: 'Desligada',
}

export const TOM_SITUACAO: Record<Situacao, 'sucesso' | 'marca' | 'neutro' | 'atencao'> = {
  vigente: 'sucesso',
  agendada: 'marca',
  expirada: 'neutro',
  esgotada: 'atencao',
  desligada: 'neutro',
}

export function situacaoDe(p: Promocao, agora: number = Date.now()): Situacao {
  if (!p.ativo) return 'desligada'
  if (p.fim_em && Date.parse(p.fim_em) <= agora) return 'expirada'
  if (p.inicio_em && Date.parse(p.inicio_em) > agora) return 'agendada'
  if (p.limite_total != null && p.usos_total >= p.limite_total) return 'esgotada'
  return 'vigente'
}

/** ISO (UTC ou com offset) -> valor de <input type="datetime-local"> em America/Sao_Paulo. */
export function isoParaCampo(iso: string | null): string {
  return iso ? `${diaSaoPaulo(iso)}T${formatarHora(iso)}` : ''
}

/**
 * Valor de <input type="datetime-local"> (horario de Sao Paulo) -> ISO com offset.
 * O Brasil nao tem horario de verao desde 2019, entao o offset de Sao Paulo e fixo em -03:00.
 */
export function campoParaIso(valor: string): string | null {
  return valor ? `${valor}:00-03:00` : null
}

// ------------------------------------------------------------------ dias da semana
// 0 = domingo ... 6 = sabado (horario de Brasilia). Copia local: modulo nao importa modulo.
export const DIAS_SEMANA = [
  { valor: 0, curto: 'Dom', longo: 'domingo' },
  { valor: 1, curto: 'Seg', longo: 'segunda' },
  { valor: 2, curto: 'Ter', longo: 'terça' },
  { valor: 3, curto: 'Qua', longo: 'quarta' },
  { valor: 4, curto: 'Qui', longo: 'quinta' },
  { valor: 5, curto: 'Sex', longo: 'sexta' },
  { valor: 6, curto: 'Sáb', longo: 'sábado' },
] as const

/** Nenhum dia marcado, ou os 7, significa "todos os dias" (o backend guarda null). */
export function diasParaApi(dias: readonly number[]): number[] | null {
  const unicos = [...new Set(dias)].sort((a, b) => a - b)
  return unicos.length === 0 || unicos.length === 7 ? null : unicos
}

/** "Só terça", "Seg, qua e sex"; null quando vale todos os dias. */
export function rotuloDias(dias: readonly number[] | null): string | null {
  const d = dias ? diasParaApi(dias) : null
  if (!d) return null
  if (d.length === 1) return `Só ${DIAS_SEMANA[d[0]!]!.longo}`
  const curtos = d.map((x) => DIAS_SEMANA[x]!.curto)
  return `${curtos.slice(0, -1).join(', ')} e ${curtos[curtos.length - 1]}`
}

/**
 * Itens que o combo aceita: sem repetir e com preço base maior que zero. Item que vende por
 * tamanho tem base R$ 0,00 e não entra no combo (a api também recusa).
 */
export function itensParaCombo<T extends { id: string; preco_centavos: number }>(
  catalogo: readonly T[],
  jaNoCombo: readonly { item_id: string }[],
): { disponiveis: T[]; semPreco: number } {
  const livres = catalogo.filter((i) => !jaNoCombo.some((l) => l.item_id === i.id))
  return {
    disponiveis: livres.filter((i) => i.preco_centavos > 0),
    semPreco: livres.filter((i) => i.preco_centavos <= 0).length,
  }
}
