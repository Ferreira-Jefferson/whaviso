// Aplica o LOTE aprovado no cardapio com UMA chamada (POST /cardapio/importacao/aplicar). A api grava
// categorias, itens, grupos e opcoes numa transacao: ou entra tudo, ou nada. Por isso nao ha
// progresso parcial nem retomada: se falhar, o cardapio fica como estava e "Tentar de novo" repete.
import { apiClient } from '@/shared/api_client'
import { ImportacaoAplicarSaida, type ImportacaoAplicarEntrada } from '@/shared/contracts/_generated/cardapio'
import type { CardapioLote } from '@/shared/contracts/_generated/cardapio_importacao'

export function totalDeItens(lote: CardapioLote): number {
  return lote.categorias.reduce((n, c) => n + c.itens.length, 0)
}

/** Itens do lote com preço 0. A api recusa item sem preço, então a tela avisa antes de criar qualquer coisa. */
export function itensSemPreco(lote: { categorias: { itens: { nome: string; preco_centavos: number }[] }[] }): string[] {
  return lote.categorias.flatMap((c) => c.itens.filter((i) => i.preco_centavos === 0).map((i) => i.nome))
}

export function avisoItensSemPreco(nomes: readonly string[]): string {
  const lista = nomes.slice(0, 3).join(', ')
  const resto = nomes.length > 3 ? ` e mais ${nomes.length - 3}` : ''
  return `Falta o preço de ${lista}${resto}. Informe o preço de cada item antes de criar o cardápio.`
}

/** Cria o cardápio todo de uma vez. Devolve quantas categorias, itens e grupos entraram. */
export async function aplicarLote(lote: ImportacaoAplicarEntrada): Promise<{ categorias: number; itens: number; grupos: number }> {
  return apiClient.post<{ categorias: number; itens: number; grupos: number }>('/cardapio/importacao/aplicar', {
    body: lote,
    schema: ImportacaoAplicarSaida,
  })
}
