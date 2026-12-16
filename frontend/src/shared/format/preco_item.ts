// Preço de item do cardápio quando o preço vem dos tamanhos: o item custa R$ 0,00 e cada tamanho
// acrescenta o seu valor. Mostrar "R$ 0,00" engana o dono (patricia-r7v-12): mostra "a partir de".
import { formatarCentavos } from './moeda'

interface OpcaoPreco {
  preco_centavos: number
  disponivel?: boolean
}
interface GrupoPreco {
  tipo: string
  aplica_a_opcao_id: string | null
  opcoes: readonly OpcaoPreco[]
}
interface ItemPreco {
  preco_centavos: number
  grupos: readonly GrupoPreco[]
}

/** Menor preço entre os tamanhos (grupo do tipo tamanho). null quando o item não tem tamanho com opção. */
export function menorPrecoDeTamanho(grupos: readonly GrupoPreco[]): number | null {
  let menor: number | null = null
  for (const g of grupos) {
    if (g.tipo !== 'tamanho' || g.aplica_a_opcao_id !== null) continue
    const precos = g.opcoes.filter((o) => o.disponivel !== false).map((o) => o.preco_centavos)
    if (precos.length === 0) continue
    const m = Math.min(...precos)
    if (menor === null || m < menor) menor = m
  }
  return menor
}

/** O preço do item vem dos tamanhos? Sim quando o item custa 0 e há tamanho que acrescenta valor. */
export function precoVemDosTamanhos(item: ItemPreco): boolean {
  if (item.preco_centavos !== 0) return false
  const menor = menorPrecoDeTamanho(item.grupos)
  return menor !== null && menor > 0
}

/** "R$ 18,00" ou, quando o preço vem dos tamanhos, "a partir de R$ 40,00" (o menor tamanho). */
export function rotuloPrecoItem(item: ItemPreco): string {
  if (precoVemDosTamanhos(item)) return `a partir de ${formatarCentavos(menorPrecoDeTamanho(item.grupos) ?? 0)}`
  return formatarCentavos(item.preco_centavos)
}
