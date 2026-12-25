// Copiar itens (com as escolhas do cliente) de uma loja para OUTRA loja da MESMA conta.
//
// Reaproveita o que já existe no destino: categoria com o mesmo nome e grupo de opções com o mesmo
// nome e tipo. O que não existe é criado como cópia. Item que já existe na categoria do destino
// (mesmo nome) não é duplicado: entra na contagem de ignorados. Nunca cruza contas: o destino
// precisa estar no escopo do usuário (mesma conta) e ser gerido por ele.
import { comTransacao, consultar, consultarUm, sql, type Executor, type Pool } from '@whaviso/shared/db'
import type { EscopoLoja, TrazerDeLojaSaida } from '@whaviso/shared/contracts'
import { naoEncontrado, regraNegocio } from '../../shared/http_errors'
import { papelPermite, prepararTrazerDeLoja } from '../../shared/tenant'
import { carregarDados, type DadosCardapio, type GrupoRow } from './repo'
import { auditar, inserirCategoria, inserirGrupo, inserirItem, inserirOpcao, upsertVinculoItem } from './repo_escrita'
import { resolverGruposDoItem } from './resolvedor'

export interface ResultadoCopia {
  copiados: number
  ignorados: number
  itens: { origem_id: string; id: string }[]
}

const chave = (s: string): string => s.trim().toLocaleLowerCase('pt-BR')

/** O destino precisa ser outra loja da mesma conta, que o usuário gere. Falha fechada com 404. */
export async function validarDestino(
  exec: Executor,
  escopo: EscopoLoja,
  origem: string,
  destino: string,
): Promise<void> {
  if (destino === origem) {
    throw regraNegocio('destino_igual_origem', 'Escolha outra loja para receber a cópia.')
  }
  const papel = escopo.papel_por_loja[destino]
  if (!escopo.loja_ids.includes(destino) || !papel || !papelPermite(papel, 'cardapio:gerir')) {
    throw naoEncontrado()
  }
  // Defesa em profundidade: o banco confirma que a loja é da conta do escopo.
  const ok = await consultarUm<{ id: string }>(
    exec,
    sql`select id from public.lojas where id = ${destino} and conta_id = ${escopo.conta_id}`,
  )
  if (!ok) throw naoEncontrado()
}

class Copiadora {
  private readonly grupoDestino = new Map<string, string>()
  private readonly opcaoDestino = new Map<string, string>()
  private readonly categoriaDestino = new Map<string, string>()
  private readonly emAndamento = new Set<string>()

  constructor(
    private readonly tx: Executor,
    private readonly destino: string,
    private readonly orig: DadosCardapio,
    private readonly dest: DadosCardapio,
  ) {}

  private async grupo(g: GrupoRow): Promise<string> {
    const feito = this.grupoDestino.get(g.id)
    if (feito) return feito
    if (this.emAndamento.has(g.id)) throw regraNegocio('grupo_ciclico', 'Grupos de opções ligados em ciclo.')
    this.emAndamento.add(g.id)

    const opcoesOrigem = this.orig.opcoes.filter((o) => o.grupo_id === g.id)
    const existente = this.dest.grupos.find((x) => x.ativo && x.tipo === g.tipo && chave(x.nome) === chave(g.nome))
    if (existente) {
      this.grupoDestino.set(g.id, existente.id)
      for (const o of opcoesOrigem) {
        const par = this.dest.opcoes.find((x) => x.grupo_id === existente.id && chave(x.nome) === chave(o.nome))
        if (par) this.opcaoDestino.set(o.id, par.id)
      }
      this.emAndamento.delete(g.id)
      return existente.id
    }

    // Adicional preso a uma opção (ex.: tamanho): copia antes o grupo dono da opção.
    let aplica: string | null = null
    if (g.aplica_a_opcao_id) {
      const op = this.orig.opcoes.find((o) => o.id === g.aplica_a_opcao_id)
      const pai = op && this.orig.grupos.find((x) => x.id === op.grupo_id)
      if (pai) await this.grupo(pai)
      aplica = this.opcaoDestino.get(g.aplica_a_opcao_id) ?? null
    }
    const id = await inserirGrupo(this.tx, this.destino, {
      nome: g.nome,
      tipo: g.tipo,
      obrigatorio: g.obrigatorio,
      min_escolhas: g.min_escolhas,
      max_escolhas: g.max_escolhas,
      aplica_a_opcao_id: aplica,
    })
    this.grupoDestino.set(g.id, id)
    for (const o of opcoesOrigem.filter((x) => x.ativo)) {
      const novo = await inserirOpcao(this.tx, this.destino, id, {
        nome: o.nome,
        preco_centavos: o.preco_centavos,
        padrao: o.padrao,
      })
      this.opcaoDestino.set(o.id, novo)
    }
    this.emAndamento.delete(g.id)
    return id
  }

  async categoria(origemId: string): Promise<string> {
    const feita = this.categoriaDestino.get(origemId)
    if (feita) return feita
    const c = this.orig.categorias.find((x) => x.id === origemId)!
    const existente = this.dest.categorias.find((x) => x.ativo && chave(x.nome) === chave(c.nome))
    const id =
      existente?.id ??
      (await inserirCategoria(this.tx, this.destino, {
        nome: c.nome,
        descricao: c.descricao,
        programacao: c.programacao,
      }))
    this.categoriaDestino.set(origemId, id)
    return id
  }

  async item(origemId: string): Promise<string | null> {
    const i = this.orig.itens.find((x) => x.id === origemId)!
    const categoriaId = await this.categoria(i.categoria_id)
    const jaTem = this.dest.itens.some((x) => x.categoria_id === categoriaId && chave(x.nome) === chave(i.nome))
    if (jaTem) return null

    const porId = new Map(this.orig.grupos.map((g) => [g.id, g]))
    const efetivos = resolverGruposDoItem(
      this.orig.vinculosCategoria.filter((v) => v.categoria_id === i.categoria_id),
      this.orig.vinculosItem.filter((v) => v.item_id === i.id),
      porId,
    )
    const novoId = await inserirItem(this.tx, this.destino, {
      categoria_id: categoriaId,
      nome: i.nome,
      descricao: i.descricao,
      preco_centavos: i.preco_centavos,
      imagem_url: i.imagem_url,
      sugerivel: i.sugerivel,
      so_encomenda: i.so_encomenda ?? false,
      programacao: i.programacao ?? null,
    })
    // O destino pode já herdar o grupo pela categoria: aí não há exceção a gravar.
    const herdados = new Set(
      this.dest.vinculosCategoria.filter((v) => v.categoria_id === categoriaId).map((v) => v.grupo_id),
    )
    let ordem = 0
    for (const e of efetivos) {
      const destinoId = await this.grupo(e.grupo)
      if (herdados.has(destinoId)) continue
      await upsertVinculoItem(this.tx, this.destino, novoId, { grupo_id: destinoId, incluir: true, ordem: ordem++ })
    }
    this.dest.itens.push({ ...i, id: novoId, categoria_id: categoriaId })
    await auditar(this.tx, this.destino, 'cardapio.item_alterado', 'item', novoId, { acao: 'copiado_de_outra_loja' })
    return novoId
  }
}

/**
 * Traz o cardápio inteiro de outra loja para a loja ativa. Só o que está ligado lá: a cópia nasce
 * ligada, então trazer item ou categoria desligados colocaria à venda o que a loja parou de vender.
 */
export async function trazerCardapioDeLoja(
  pool: Pool,
  escopo: EscopoLoja,
  destino: string,
  origem: string,
): Promise<TrazerDeLojaSaida> {
  return comTransacao(pool, async (tx) => {
    await prepararTrazerDeLoja(tx, escopo, origem, destino, 'cardapio:ver')
    const [orig, dest] = [await carregarDados(tx, origem), await carregarDados(tx, destino)]
    const copiadora = new Copiadora(tx, destino, orig, dest)
    let copiados = 0
    let ignorados = 0
    for (const c of orig.categorias.filter((x) => x.ativo)) {
      for (const i of orig.itens.filter((x) => x.ativo && x.categoria_id === c.id)) {
        if (await copiadora.item(i.id)) copiados++
        else ignorados++
      }
    }
    return { copiados, ignorados }
  })
}

export async function copiarItensParaLoja(
  pool: Pool,
  escopo: EscopoLoja,
  origem: string,
  destino: string,
  itemIds: readonly string[],
): Promise<ResultadoCopia> {
  const unicos = [...new Set(itemIds)]
  return comTransacao(pool, async (tx) => {
    await validarDestino(tx, escopo, origem, destino)
    const doOrigem = await consultar<{ id: string }>(
      tx,
      sql`select id from public.itens where loja_id = ${origem} and id = any(${unicos}::uuid[])`,
    )
    if (doOrigem.length !== unicos.length) throw naoEncontrado()

    const [orig, dest] = [await carregarDados(tx, origem), await carregarDados(tx, destino)]
    const copiadora = new Copiadora(tx, destino, orig, dest)
    const itens: ResultadoCopia['itens'] = []
    let ignorados = 0
    // Ordem do cardápio de origem, para o destino ficar parecido.
    const ordenados = orig.itens.filter((i) => unicos.includes(i.id))
    for (const i of ordenados) {
      const novo = await copiadora.item(i.id)
      if (novo) itens.push({ origem_id: i.id, id: novo })
      else ignorados++
    }
    return { copiados: itens.length, ignorados, itens }
  })
}
