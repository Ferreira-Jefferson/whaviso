// Regra do acerto do motoboy por regime (pura, sem banco). Usada pelo acerto do dono e pelo link do motoboy.
import type * as repo from './repo'

/** Meses-calendario (SP) distintos em [de,ate] inclusive. Ex.: 2026-01-20..2026-02-05 = 2. */
export function mesesNoPeriodo(de: string, ate: string): number {
  const [ay, am] = de.split('-').map(Number)
  const [by, bm] = ate.split('-').map(Number)
  return (by! * 12 + bm!) - (ay! * 12 + am!) + 1
}

/**
 * Meses do fixo por mes no periodo. Dia depois de hoje nao e dia trabalhado: so aparece porque a
 * entrega concluida depois de um acerto pago cai no dia seguinte ao pago. Contar o mes dele faria o
 * fixo por mes valer um mes a mais na virada (hoje 31/12, entrega em 01/01).
 */
export function mesesDoPeriodo(de: string, ate: string, hoje: string): number {
  const fim = ate > hoje && hoje >= de ? hoje : ate
  return mesesNoPeriodo(de, fim)
}

/** Parcela fixa derivada e total do regime. fixo: 0 em por_entrega; por dia trabalhado ou por mes. */
export function calcularAcerto(g: repo.AcertoAgregadoDb, meses: number): { fixo: number; total: number } {
  const temFixo = g.regime_pagamento === 'fixo' || g.regime_pagamento === 'fixo_mais_entrega'
  const temEntrega = g.regime_pagamento === 'por_entrega' || g.regime_pagamento === 'fixo_mais_entrega'
  const fixo = !temFixo
    ? 0
    : g.periodicidade_fixo === 'dia'
      ? g.valor_fixo_centavos * g.dias_trabalhados
      : g.valor_fixo_centavos * meses
  const total = (temFixo ? fixo : 0) + (temEntrega ? g.entregas_centavos : 0) + g.ajustes_centavos
  return { fixo, total }
}

/**
 * O que ainda se deve no periodo: só lançamentos fora de acerto pago. O fixo por mês já pago some;
 * o fixo por dia conta só os dias com entrega que ainda não foram pagos.
 */
export function calcularAPagar(g: repo.AcertoAgregadoDb, meses: number): number {
  const temFixo = g.regime_pagamento === 'fixo' || g.regime_pagamento === 'fixo_mais_entrega'
  const temEntrega = g.regime_pagamento === 'por_entrega' || g.regime_pagamento === 'fixo_mais_entrega'
  const fixo = !temFixo
    ? 0
    : g.periodicidade_fixo === 'dia'
      ? g.valor_fixo_centavos * g.dias_abertos
      : g.pago ? 0 : g.valor_fixo_centavos * meses
  return Math.max(fixo + (temEntrega ? g.entregas_abertas_centavos : 0) + g.ajustes_abertos_centavos, 0)
}

/**
 * Situação de pagamento do período. `pago` só vale quando nada fica em aberto: com parte paga e parte
 * não, o período mostra o que já foi pago e o que falta (`aPagar`).
 */
export function situacaoPagamento(
  g: repo.AcertoAgregadoDb, meses: number,
): { aPagar: number; pagoCentavos: number; pago: boolean } {
  const aPagar = calcularAPagar(g, meses)
  const total = calcularAcerto(g, meses).total
  return {
    aPagar,
    pagoCentavos: g.pago ? Math.max(total - aPagar, 0) : 0,
    pago: g.pago && aPagar === 0,
  }
}
