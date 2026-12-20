/** Soma do dinheiro que o motoboy recebe nas paradas e devolve à loja (o troco já fica de fora).
 *  Regra única: a tela da dona (Entregas) e o link do motoboy usam esta função. */
export function dinheiroAvoltar(paradas: { forma_pagamento: string | null; total_centavos: number }[]): number {
  return paradas.reduce((s, c) => (c.forma_pagamento === 'dinheiro' ? s + c.total_centavos : s), 0)
}
