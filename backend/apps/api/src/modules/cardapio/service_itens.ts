// Regras de itens e das EXCECOES de grupos por item (acrescentar / remover o herdado).
//
// Sem DELETE no grant, o PUT de excecoes reconcilia por neutralizacao: uma linha de item_grupos so
// vale como excecao "real" quando acrescenta o que a categoria nao tem (incluir=true) ou remove o
// que ela tem (incluir=false). Linha omitida do PUT vira neutra (incluir = herdado), sem efeito no
// resolvedor, e some das saidas. Ao mover o item de categoria, as excecoes sao resetadas.
import { comTransacao, type Executor, type Pool } from '@whaviso/shared/db'
import { naoEncontrado, regraNegocio } from '../../shared/http_errors'
import { itemSaida } from './mapeadores'
import { excecoesReais } from './resolvedor'
import {
  contarGruposDaLoja,
  obterCategoria,
  obterGrupo,
  obterItem,
  opcoesDoGrupo,
  vinculosDaCategoria,
  vinculosDoItem,
  type ItemRow,
} from './repo'
import {
  auditar,
  gravarItem,
  inserirItem,
  neutralizarVinculoItem,
  upsertVinculoItem,
} from './repo_escrita'
import type { ExcecaoItem, ItemSaida, Programacao } from './schemas'

/** Hosts permitidos para `imagem_url` (sufixo com fronteira de ponto). Somente https. */
export const HOSTS_IMAGEM_PERMITIDOS = ['supabase.co', 'supabase.in'] as const

export function validarImagemUrl(url: string | null): void {
  if (url === null) return
  let u: URL
  try {
    u = new URL(url)
  } catch {
    throw regraNegocio('imagem_url_invalida', 'URL de imagem inválida')
  }
  const host = u.hostname.toLowerCase()
  const ok =
    u.protocol === 'https:' &&
    u.username === '' &&
    u.password === '' &&
    u.port === '' &&
    HOSTS_IMAGEM_PERMITIDOS.some((h) => host === h || host.endsWith(`.${h}`))
  if (!ok) throw regraNegocio('imagem_url_invalida', 'Imagem deve ser https de um host permitido')
}

export type ItemMutacao = ItemSaida & { excecoes_resetadas: boolean }

async function categoriaAtivaOu422(exec: Executor, lojaId: string, categoriaId: string): Promise<void> {
  const c = await obterCategoria(exec, lojaId, categoriaId)
  if (!c) throw regraNegocio('referencia_invalida', 'Categoria não pertence a loja')
  if (!c.ativo) throw regraNegocio('categoria_inativa', 'O item precisa de uma categoria ativa')
}

async function montar(exec: Executor, lojaId: string, id: string): Promise<ItemSaida> {
  const i = await obterItem(exec, lojaId, id)
  if (!i) throw naoEncontrado()
  const [doCat, doItem] = await Promise.all([
    vinculosDaCategoria(exec, lojaId, i.categoria_id),
    vinculosDoItem(exec, lojaId, id),
  ])
  return itemSaida(i, doCat, doItem, new Date())
}

/**
 * Item de preço 0 só vale quando o preço vem dos tamanhos: o item tem um grupo de tamanho ativo
 * com alguma opção acima de zero (herdado da categoria ou por exceção do item). A tela avisa o
 * dono; a api repete a regra para que a importação e a chamada direta não criem item de graça.
 */
async function precoZeroPermitido(
  exec: Executor,
  lojaId: string,
  categoriaId: string,
  itemId: string | null,
  declaradoPorTamanho: boolean,
): Promise<boolean> {
  if (declaradoPorTamanho) return true
  const doCat = await vinculosDaCategoria(exec, lojaId, categoriaId)
  const ids = new Set(doCat.map((v) => v.grupo_id))
  if (itemId) {
    for (const v of await vinculosDoItem(exec, lojaId, itemId)) {
      if (v.incluir) ids.add(v.grupo_id)
      else ids.delete(v.grupo_id)
    }
  }
  for (const id of ids) {
    const g = await obterGrupo(exec, lojaId, id)
    if (!g || !g.ativo || g.tipo !== 'tamanho') continue
    if ((await opcoesDoGrupo(exec, lojaId, id)).some((o) => o.ativo && o.preco_centavos > 0)) return true
  }
  return false
}

const MSG_PRECO_ZERO =
  'Informe o preço do item. Se o preço muda por tamanho, use um grupo de tamanhos com valores nas opções.'

export async function criarItem(
  pool: Pool,
  lojaId: string,
  e: {
    categoria_id: string
    nome: string
    descricao: string | null
    preco_centavos: number
    imagem_url: string | null
    sugerivel: boolean
    so_encomenda?: boolean
    programacao?: Programacao | null | undefined
    ordem?: number | undefined
    preco_por_tamanho?: boolean | undefined
  },
): Promise<ItemMutacao> {
  validarImagemUrl(e.imagem_url)
  return comTransacao(pool, async (tx) => {
    await categoriaAtivaOu422(tx, lojaId, e.categoria_id)
    if (
      e.preco_centavos === 0 &&
      !(await precoZeroPermitido(tx, lojaId, e.categoria_id, null, e.preco_por_tamanho === true))
    ) {
      throw regraNegocio('preco_obrigatorio', MSG_PRECO_ZERO)
    }
    const id = await inserirItem(tx, lojaId, e)
    await auditar(tx, lojaId, 'cardapio.item_alterado', 'item', id, { acao: 'criado' })
    return { ...(await montar(tx, lojaId, id)), excecoes_resetadas: false }
  })
}

export async function atualizarItem(
  pool: Pool,
  lojaId: string,
  id: string,
  p: Partial<Omit<ItemRow, 'id' | 'esgotado_ate'>> & { preco_por_tamanho?: boolean | undefined },
): Promise<ItemMutacao> {
  if (p.imagem_url !== undefined) validarImagemUrl(p.imagem_url)
  return comTransacao(pool, async (tx) => {
    const atual = await obterItem(tx, lojaId, id)
    if (!atual) throw naoEncontrado()
    const novo: ItemRow = {
      ...atual,
      categoria_id: p.categoria_id ?? atual.categoria_id,
      nome: p.nome ?? atual.nome,
      descricao: p.descricao === undefined ? atual.descricao : p.descricao,
      preco_centavos: p.preco_centavos ?? atual.preco_centavos,
      imagem_url: p.imagem_url === undefined ? atual.imagem_url : p.imagem_url,
      sugerivel: p.sugerivel ?? atual.sugerivel,
      so_encomenda: p.so_encomenda ?? atual.so_encomenda ?? false,
      programacao: p.programacao === undefined ? (atual.programacao ?? null) : p.programacao,
      ativo: p.ativo ?? atual.ativo,
      ordem: p.ordem ?? atual.ordem,
    }
    const moveu = novo.categoria_id !== atual.categoria_id
    // Só barra quando este PATCH põe o preço em 0: item antigo de preço 0 segue editável.
    if (
      p.preco_centavos === 0 &&
      atual.preco_centavos !== 0 &&
      !(await precoZeroPermitido(tx, lojaId, novo.categoria_id, id, p.preco_por_tamanho === true))
    ) {
      throw regraNegocio('preco_obrigatorio', MSG_PRECO_ZERO)
    }
    // Item ativo precisa de categoria ativa (criar, mover, ou reativar o item).
    if (moveu || (novo.ativo && !atual.ativo)) await categoriaAtivaOu422(tx, lojaId, novo.categoria_id)

    let resetou = false
    if (moveu) {
      const [antigaCat, novaCat, vinculos] = await Promise.all([
        vinculosDaCategoria(tx, lojaId, atual.categoria_id),
        vinculosDaCategoria(tx, lojaId, novo.categoria_id),
        vinculosDoItem(tx, lojaId, id),
      ])
      const herdadosNovos = new Set(novaCat.map((v) => v.grupo_id))
      resetou = excecoesReais(new Set(antigaCat.map((v) => v.grupo_id)), vinculos).length > 0
      // Excecoes pertencem ao contexto da categoria antiga: todas viram neutras na nova.
      for (const v of vinculos) {
        await neutralizarVinculoItem(tx, lojaId, id, v.grupo_id, herdadosNovos.has(v.grupo_id))
      }
    }
    await gravarItem(tx, lojaId, novo)
    await auditar(tx, lojaId, 'cardapio.item_alterado', 'item', id, {
      acao: 'atualizado',
      campos: Object.keys(p),
      excecoes_resetadas: resetou,
    })
    return { ...(await montar(tx, lojaId, id)), excecoes_resetadas: resetou }
  })
}

/** Registra APENAS excecoes; rejeita redundantes (acrescentar o ja herdado, remover o nao herdado). */
export async function definirExcecoesDoItem(
  pool: Pool,
  lojaId: string,
  itemId: string,
  excecoes: readonly ExcecaoItem[],
): Promise<ItemSaida> {
  return comTransacao(pool, async (tx) => {
    const item = await obterItem(tx, lojaId, itemId)
    if (!item) throw naoEncontrado()
    const ids = excecoes.map((x) => x.grupo_id)
    if (new Set(ids).size !== ids.length) throw regraNegocio('ids_duplicados', 'Grupo repetido na lista')
    if ((await contarGruposDaLoja(tx, lojaId, ids)) !== ids.length) {
      throw regraNegocio('referencia_invalida', 'Algum grupo não pertence a loja')
    }
    const doCat = await vinculosDaCategoria(tx, lojaId, item.categoria_id)
    const herdados = new Set(doCat.map((v) => v.grupo_id))
    for (const x of excecoes) {
      if (x.incluir === herdados.has(x.grupo_id)) {
        throw regraNegocio(
          'excecao_redundante',
          x.incluir
            ? 'O grupo já é herdado da categoria: não há o que acrescentar'
            : 'O grupo não é herdado da categoria: não há o que remover',
        )
      }
    }
    const desejados = new Set(ids)
    for (const v of await vinculosDoItem(tx, lojaId, itemId)) {
      if (!desejados.has(v.grupo_id)) await neutralizarVinculoItem(tx, lojaId, itemId, v.grupo_id, herdados.has(v.grupo_id))
    }
    for (const x of excecoes) await upsertVinculoItem(tx, lojaId, itemId, x)
    await auditar(tx, lojaId, 'cardapio.item_alterado', 'item', itemId, {
      acao: 'excecoes_definidas',
      total: excecoes.length,
    })
    return montar(tx, lojaId, itemId)
  })
}
