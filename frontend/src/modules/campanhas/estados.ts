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
