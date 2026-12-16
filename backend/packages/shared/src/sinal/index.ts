// Sinal da encomenda: percentual do total cobrado antes da entrega. Função pura, usada pelo
// atendente. A api tem a mesma regra em `apps/api/src/modules/pagamentos/sinal.ts`; o teste
// `sinal.test.ts` fixa os mesmos casos para os valores nunca divergirem.

/**
 * Sinal em centavos: percentual do total, arredondado para o centavo mais próximo
 * (metade sobe). 50% de R$ 100,01 dá R$ 50,01. Percentual nulo ou 0 = a loja não pede sinal.
 */
export function calcularSinalCentavos(totalCentavos: number, percentual: number | null): number {
  if (!percentual || percentual <= 0 || totalCentavos <= 0) return 0
  return Math.min(totalCentavos, Math.floor((totalCentavos * percentual + 50) / 100))
}
