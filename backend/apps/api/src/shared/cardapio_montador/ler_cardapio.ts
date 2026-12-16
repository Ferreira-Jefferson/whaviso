// Leitura do cardapio (read-model) para montar pedido ou lancar item na comanda. Compartilhado
// entre `pedidos` e `salao` para as duas telas aplicarem as MESMAS regras (grupo obrigatorio,
// programacao por dia da semana). Acesso a dados so via @whaviso/shared/db com sql parametrizado.
import { consultar, sql, type Executor } from '@whaviso/shared/db'
import type {
  CategoriaRow, GrupoRow, ItemRow, OpcaoRow, VinculoItemRow, VinculoRow,
} from './cardapio_leitura'
import type { CardapioLido } from './montador'

function agrupar<T>(linhas: readonly T[], chave: (l: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const l of linhas) {
    const k = chave(l)
    const a = m.get(k)
    if (a) a.push(l)
    else m.set(k, [l])
  }
  return m
}

export async function lerCardapio(exec: Executor, lojaId: string, itemIds: string[]): Promise<CardapioLido> {
  const itens = await consultar<ItemRow>(
    exec,
    sql`select id, categoria_id, nome, preco_centavos, ativo, esgotado_ate, programacao,
               controla_estoque, quantidade_disponivel, so_encomenda
          from public.itens where loja_id = ${lojaId} and id = any(${itemIds}::uuid[])`,
  )
  const catIds = [...new Set(itens.map((i) => i.categoria_id))]
  const categorias = await consultar<CategoriaRow & { id: string }>(
    exec,
    sql`select id, ativo, programacao from public.categorias
         where loja_id = ${lojaId} and id = any(${catIds}::uuid[])`,
  )
  const vincCat = await consultar<VinculoRow & { categoria_id: string }>(
    exec,
    sql`select categoria_id, grupo_id, ordem from public.categoria_grupos
         where loja_id = ${lojaId} and categoria_id = any(${catIds}::uuid[])`,
  )
  const vincItem = await consultar<VinculoItemRow>(
    exec,
    sql`select item_id, grupo_id, incluir, ordem from public.item_grupos
         where loja_id = ${lojaId} and item_id = any(${itemIds}::uuid[])`,
  )
  const grupos = await consultar<GrupoRow>(
    exec,
    sql`select id, nome, obrigatorio, min_escolhas::int as min_escolhas, case when tipo = 'tamanho' then 1 else max_escolhas::int end as max_escolhas,
               aplica_a_opcao_id, ativo, ordem from public.grupos_opcoes where loja_id = ${lojaId}`,
  )
  const opcoes = await consultar<OpcaoRow>(
    exec,
    sql`select id, grupo_id, nome, preco_centavos, ativo, esgotado_ate
          from public.opcoes where loja_id = ${lojaId}`,
  )
  return {
    itens: new Map(itens.map((i) => [i.id, i])),
    categorias: new Map(categorias.map((c) => [c.id, c])),
    grupos: new Map(grupos.map((g) => [g.id, g])),
    opcoes: new Map(opcoes.map((o) => [o.id, o])),
    vinculosCategoria: agrupar(vincCat, (v) => v.categoria_id),
    vinculosItem: agrupar(vincItem, (v) => v.item_id),
  }
}
