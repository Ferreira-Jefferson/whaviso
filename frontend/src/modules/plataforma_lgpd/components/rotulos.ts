const MAX_NOMES = 2

/** Rótulo da conta na lista: o nome da conta e os nomes das lojas dela.
 * Contas de mesmo nome se distinguem pelas lojas; passando de 2 lojas, o resto vira "+N". */
export function rotuloConta(c: { nome: string; qtd_lojas: number; nomes_lojas: string[] }): string {
  if (c.qtd_lojas === 0) return `${c.nome} (sem lojas)`
  const nomes = c.nomes_lojas.slice(0, MAX_NOMES).join(', ')
  const resto = c.qtd_lojas - Math.min(c.nomes_lojas.length, MAX_NOMES)
  return `${c.nome}: ${nomes}${resto > 0 ? ` +${resto}` : ''}`
}
