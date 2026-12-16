// Regra do valor da cobrança Pix de uma encomenda. Função pura: o service lê o pedido e a loja.

/**
 * Sinal em centavos: percentual do total, arredondado para o centavo mais próximo
 * (metade sobe). 50% de R$ 100,01 dá R$ 50,01. Percentual nulo ou 0 = a loja não pede sinal.
 */
export function calcularSinalCentavos(totalCentavos: number, percentual: number | null): number {
  if (!percentual || percentual <= 0 || totalCentavos <= 0) return 0
  return Math.min(totalCentavos, Math.floor((totalCentavos * percentual + 50) / 100))
}

export interface EntradaValorCobranca {
  totalCentavos: number
  /** Sinal já registrado no pedido (dinheiro ou Pix conciliado). */
  sinalRegistradoCentavos: number
  /** Soma das cobranças Pix já pagas. */
  pagoOnlineCentavos: number
  encomenda: boolean
  percentualSinal: number | null
  modo: 'automatico' | 'total'
}

/**
 * Valor que a nova cobrança Pix pede. Nunca passa do que ainda falta receber.
 * - encomenda com sinal na loja, modo automático: cobra o sinal (o que ainda falta dele);
 *   se o sinal já entrou, cobra o restante do total;
 * - nos demais casos (pedido comum, loja sem sinal, modo total): cobra o que falta do total.
 * Devolve 0 quando não falta nada.
 */
export function valorDaCobranca(e: EntradaValorCobranca): { valor: number; tipo: 'sinal' | 'total' } {
  const jaRecebido = Math.max(e.pagoOnlineCentavos, Math.min(e.totalCentavos, e.sinalRegistradoCentavos))
  const falta = Math.max(0, e.totalCentavos - jaRecebido)
  if (e.modo === 'automatico' && e.encomenda) {
    const sinalAlvo = calcularSinalCentavos(e.totalCentavos, e.percentualSinal)
    const faltaDoSinal = sinalAlvo - jaRecebido
    if (faltaDoSinal > 0) return { valor: faltaDoSinal, tipo: 'sinal' }
  }
  return { valor: falta, tipo: 'total' }
}
