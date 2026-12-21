// Aplica o lote de uma importacao aprovada numa transacao so: ou entra tudo, ou nada (tema 37).
// Usa as mesmas primitivas de escrita do cardapio, sem abrir uma transacao por categoria/item/grupo.
import { comTransacao, type Pool } from '@whaviso/shared/db'
import { regraNegocio } from '../../shared/http_errors'
import { auditar, inserirCategoria, inserirGrupo, inserirItem, inserirOpcao, upsertVinculoItem } from './repo_escrita'
import { validarGrupo } from './service_grupos'
import { obterCategoria, type OpcaoRow } from './repo'
import type { ImportacaoAplicarEntrada, ImportacaoAplicarSaida } from './schemas'

export async function aplicarImportacao(
  pool: Pool,
  lojaId: string,
  e: ImportacaoAplicarEntrada,
): Promise<ImportacaoAplicarSaida> {
  // Valida tudo antes de abrir a transacao: a mensagem aponta o item e nada e escrito.
  const semPreco = e.categorias.flatMap((c) => c.itens.filter((i) => i.preco_centavos === 0).map((i) => i.nome))
  if (semPreco.length > 0) {
    const lista = semPreco.slice(0, 3).join(', ')
    const resto = semPreco.length > 3 ? ` e mais ${semPreco.length - 3}` : ''
    throw regraNegocio('preco_obrigatorio', `Falta o preço de ${lista}${resto}. Informe o preço de cada item antes de criar o cardápio.`)
  }
  return comTransacao(pool, async (tx) => {
    let itens = 0
    let grupos = 0
    for (const c of e.categorias) {
      let categoriaId: string
      if (c.categoria_id) {
        const existente = await obterCategoria(tx, lojaId, c.categoria_id)
        if (!existente || !existente.ativo) {
          throw regraNegocio('categoria_invalida', `A categoria ${c.nome} não existe mais ou está desligada.`)
        }
        categoriaId = existente.id
      } else {
        categoriaId = await inserirCategoria(tx, lojaId, { nome: c.nome, descricao: c.descricao, programacao: null })
      }
      for (const i of c.itens) {
        const itemId = await inserirItem(tx, lojaId, {
          categoria_id: categoriaId,
          nome: i.nome,
          descricao: i.descricao,
          preco_centavos: i.preco_centavos,
          imagem_url: null,
          sugerivel: false,
          so_encomenda: false,
          programacao: null,
        })
        itens += 1
        for (const [ordem, g] of i.grupos.entries()) {
          const base = {
            nome: g.nome,
            tipo: g.tipo,
            obrigatorio: g.obrigatorio,
            min_escolhas: g.min_escolhas,
            max_escolhas: g.max_escolhas,
            aplica_a_opcao_id: null,
          }
          validarGrupo(
            { ...base, id: '', ativo: true, ordem: 0 },
            g.opcoes.map((_, n) => ({ padrao: false, ativo: true, ordem: n })) as OpcaoRow[],
          )
          const grupoId = await inserirGrupo(tx, lojaId, base)
          for (const o of g.opcoes) await inserirOpcao(tx, lojaId, grupoId, { nome: o.nome, preco_centavos: o.preco_centavos, padrao: false })
          await upsertVinculoItem(tx, lojaId, itemId, { grupo_id: grupoId, incluir: true, ordem })
          grupos += 1
        }
      }
    }
    await auditar(tx, lojaId, 'cardapio.item_alterado', 'importacao', crypto.randomUUID(), {
      acao: 'importacao_aplicada',
      categorias: e.categorias.length,
      itens,
      grupos,
    })
    return { categorias: e.categorias.length, itens, grupos }
  })
}
