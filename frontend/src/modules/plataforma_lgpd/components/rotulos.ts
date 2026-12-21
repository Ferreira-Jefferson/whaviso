import { formatarData } from '@/shared/format/data'

const MAX_NOMES = 2

/** Rótulo da conta na lista: o nome da conta e os nomes das lojas dela.
 * Contas de mesmo nome se distinguem pelas lojas; passando de 2 lojas, o resto vira "+N". */
export function rotuloConta(c: { nome: string; qtd_lojas: number; nomes_lojas: string[] }): string {
  if (c.qtd_lojas === 0) return `${c.nome} (sem lojas)`
  const nomes = c.nomes_lojas.slice(0, MAX_NOMES).join(', ')
  const resto = c.qtd_lojas - Math.min(c.nomes_lojas.length, MAX_NOMES)
  return `${c.nome}: ${nomes}${resto > 0 ? ` +${resto}` : ''}`
}

interface ContaRotulavel {
  id: string
  nome: string
  criado_em: string
  qtd_lojas: number
  nomes_lojas: string[]
}

/** Rótulos da lista de contas. Texto repetido ganha a data de criação; se ainda repetir, o início do id. */
export function rotulosContas(contas: ReadonlyArray<ContaRotulavel>): string[] {
  const base = contas.map(rotuloConta)
  const repete = (lista: string[], i: number) => lista.filter((r) => r === lista[i]).length > 1
  const comData = base.map((r, i) => (repete(base, i) ? `${r} (criada em ${formatarData(contas[i]!.criado_em)})` : r))
  return comData.map((r, i) => (repete(comData, i) ? `${r} #${contas[i]!.id.slice(0, 4)}` : r))
}
