// Rotulos e tons de status e segmento de campanha.
import type { CampanhaSegmento, CampanhaStatus } from './api'

export const ROTULO_STATUS: Record<CampanhaStatus, string> = {
  rascunho: 'Rascunho',
  enfileirada: 'Disparada',
  cancelada: 'Cancelada',
}

export const TOM_STATUS: Record<CampanhaStatus, 'neutro' | 'sucesso' | 'erro'> = {
  rascunho: 'neutro',
  enfileirada: 'sucesso',
  cancelada: 'erro',
}

export const SEGMENTOS: ReadonlyArray<CampanhaSegmento> = [
  'campeao',
  'fiel',
  'novo',
  'ocasional',
  'em_risco',
  'perdido',
  'sem_pedido',
]

export const ROTULO_SEGMENTO: Record<CampanhaSegmento, string> = {
  campeao: 'Campeões',
  fiel: 'Fiéis',
  novo: 'Novos',
  ocasional: 'Ocasionais',
  em_risco: 'Em risco',
  perdido: 'Perdidos',
  sem_pedido: 'Sem pedido',
}

export function rotuloPublico(filtro: { segmento?: CampanhaSegmento; dias_sem_comprar?: number }): string {
  const partes: string[] = []
  if (filtro.segmento) partes.push(ROTULO_SEGMENTO[filtro.segmento])
  if (filtro.dias_sem_comprar) partes.push(`sem comprar há ${filtro.dias_sem_comprar} dias ou mais`)
  return partes.length > 0 ? partes.join(', ') : 'Todos que podem receber'
}

/** Por que ninguém recebe: o público não tem cliente, ou todos recusaram marketing. */
export function mensagemPublicoVazio(semConsentimento: number): string {
  if (semConsentimento === 1) {
    return 'O único cliente deste público pediu para não receber marketing. Ajuste o segmento antes de disparar.'
  }
  if (semConsentimento > 1) {
    return `Os ${semConsentimento} clientes deste público pediram para não receber marketing. Ajuste o segmento antes de disparar.`
  }
  return 'Nenhum cliente da loja se encaixa neste público ainda. Ajuste o segmento ou os dias sem comprar antes de disparar.'
}

/** Custo estimado do disparo: destinatários vezes o preço do template. Nulo sem preço cadastrado. */
export function custoEstimadoCentavos(destinatarios: number, precoEnvioCentavos: number | null): number | null {
  if (precoEnvioCentavos === null) return null
  return destinatarios * precoEnvioCentavos
}
