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
 * SALDO a pagar: so lancamentos sem acerto, em qualquer data (o periodo da consulta nao entra). O fixo
 * por dia conta os dias com entrega ainda nao pagos; o fixo por mes conta os meses com entrega ainda
 * nao pagos e sem nenhuma entrega paga (o mes nao se paga 2 vezes).
 */
export function calcularAPagar(g: repo.AcertoAgregadoDb): number {
  const temFixo = g.regime_pagamento === 'fixo' || g.regime_pagamento === 'fixo_mais_entrega'
  const temEntrega = g.regime_pagamento === 'por_entrega' || g.regime_pagamento === 'fixo_mais_entrega'
  const fixo = !temFixo
    ? 0
    : g.periodicidade_fixo === 'dia'
      ? g.valor_fixo_centavos * g.dias_abertos
      : g.valor_fixo_centavos * g.meses_abertos
  return Math.max(fixo + (temEntrega ? g.entregas_abertas_centavos : 0) + g.ajustes_abertos_centavos, 0)
}

/** Parte do periodo que ja esta em acerto pago (so consulta). */
export function calcularPagoNoPeriodo(g: repo.AcertoAgregadoDb): number {
  if (!g.pago_no_periodo) return 0
  const temFixo = g.regime_pagamento === 'fixo' || g.regime_pagamento === 'fixo_mais_entrega'
  const temEntrega = g.regime_pagamento === 'por_entrega' || g.regime_pagamento === 'fixo_mais_entrega'
  const fixo = !temFixo
    ? 0
    : g.periodicidade_fixo === 'dia'
      ? g.valor_fixo_centavos * g.dias_pagos_periodo
      : g.valor_fixo_centavos * g.meses_pagos_periodo
  return Math.max(fixo + (temEntrega ? g.entregas_pagas_periodo_centavos : 0) + g.ajustes_pagos_periodo_centavos, 0)
}

/**
 * Situacao do periodo consultado. `pago` so vale quando o periodo tem lancamento pago e nenhum em
 * aberto. `aPagar` e o saldo da pessoa (fora do periodo tambem).
 */
export function situacaoPagamento(g: repo.AcertoAgregadoDb): { aPagar: number; pagoCentavos: number; pago: boolean } {
  return {
    aPagar: calcularAPagar(g),
    pagoCentavos: calcularPagoNoPeriodo(g),
    pago: g.pago_no_periodo && !g.aberto_no_periodo,
  }
}
