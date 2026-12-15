/** Conta só as lojas em que o motoboy atende hoje; a que está inativa aparece à parte. */
export function rotuloQuantasLojas(lojas: ReadonlyArray<{ ativo: boolean }>): string {
  const ativas = lojas.filter((l) => l.ativo).length
  const inativas = lojas.length - ativas
  const base = ativas === 1 ? '1 loja' : `${ativas} lojas`
  if (inativas === 0) return base
  return `${base} · ${inativas === 1 ? '1 inativa' : `${inativas} inativas`}`
}
