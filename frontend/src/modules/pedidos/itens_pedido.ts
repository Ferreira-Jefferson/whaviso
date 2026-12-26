// Regras puras do item dentro do Novo pedido: grupos que valem, escolhas, preço, resumo e o que dá para
// repetir da unidade anterior. A api refaz preço e validação ao lançar; aqui é só o que a tela mostra.
import type { GrupoResolvido, ItemResolvido } from '@/shared/contracts/_generated/cardapio'

export type Opcao = GrupoResolvido['opcoes'][number]

export interface Linha {
  chave: number
  itemId: string
  /** Grupo cuja opção dá nome ao item no pedido ("Parmegiana de frango", dentro de "Marmita especial"). */
  grupoNome: string | null
  quantidade: number
  opcoes: ReadonlySet<string>
  observacao: string
  /** Já concluído ou deixado para trás: não oferece mais a repetição. */
  feito: boolean
}

export const ehTamanho = (g: GrupoResolvido): boolean => g.tipo === 'tamanho' && g.aplica_a_opcao_id === null

export const disponiveis = (g: GrupoResolvido): Opcao[] => g.opcoes.filter((o) => o.disponivel)

/** Grupos que valem para as escolhas feitas: um adicional preso a um tamanho só aparece com aquele tamanho. */
export function gruposQueValem(item: ItemResolvido, opcoes: ReadonlySet<string>): GrupoResolvido[] {
  return item.grupos.filter((g) => disponiveis(g).length > 0 && (g.aplica_a_opcao_id === null || opcoes.has(g.aplica_a_opcao_id)))
}

/** Tira as escolhas que deixaram de valer (ex.: trocou o tamanho e o adicional era só do outro). */
export function semSobras(item: ItemResolvido, opcoes: ReadonlySet<string>): Set<string> {
  let atual = new Set(opcoes)
  for (;;) {
    const validas = new Set(gruposQueValem(item, atual).flatMap((g) => g.opcoes.map((o) => o.id)))
    const prox = new Set([...atual].filter((id) => validas.has(id)))
    if (prox.size === atual.size) return prox
    atual = prox
  }
}

export const minimoDoGrupo = (g: GrupoResolvido): number => (g.obrigatorio ? Math.max(1, g.min_escolhas) : g.min_escolhas)

export const escolhidas = (g: GrupoResolvido, opcoes: ReadonlySet<string>): Opcao[] => g.opcoes.filter((o) => opcoes.has(o.id))

/** Escolha que faz parte do item (guarnição, sabor): abre sozinha. As outras ficam no botão "+ Adicionais". */
export const ehPrincipal = (g: GrupoResolvido): boolean =>
  minimoDoGrupo(g) > 0 || (g.tipo !== 'adicional' && g.max_escolhas !== null && g.max_escolhas > 1)

/** Já tem tudo o que cabe: o grupo recolhe e mostra só o que foi marcado. */
export const estaCheio = (g: GrupoResolvido, n: number): boolean => g.max_escolhas !== null && n >= g.max_escolhas

/** Quantas passaram do combinado. Não bloqueia: só avisa. */
export const aMais = (g: GrupoResolvido, n: number): number => (g.max_escolhas !== null && g.max_escolhas > 1 ? Math.max(0, n - g.max_escolhas) : 0)

/** "Guarnições (até 2)" vira "Guarnições": a conta ao lado já diz o limite. */
export const nomeDoGrupo = (g: GrupoResolvido): string => g.nome.replace(/\s*\(até \d+\)\s*$/i, '') || g.nome

/** Marca ou desmarca. Escolha única troca a anterior; em várias escolhas o máximo não bloqueia. */
export function alternar(item: ItemResolvido, opcoes: ReadonlySet<string>, g: GrupoResolvido, id: string): Set<string> {
  const prox = new Set(opcoes)
  if (prox.has(id)) prox.delete(id)
  else {
    if (g.max_escolhas === 1) for (const o of g.opcoes) prox.delete(o.id)
    prox.add(id)
  }
  return semSobras(item, prox)
}

/** Grupos da edição, sem o tamanho e sem o que dá nome ao item. Primeiro o que faz parte do item, depois os adicionais. */
export function gruposDaEdicao(item: ItemResolvido, l: Linha): GrupoResolvido[] {
  const gs = gruposQueValem(item, l.opcoes).filter((g) => !ehTamanho(g) && g.id !== l.grupoNome)
  return [...gs.filter(ehPrincipal), ...gs.filter((g) => !ehPrincipal(g))]
}

export function precoUnitario(item: ItemResolvido, opcoes: ReadonlySet<string>): number {
  let v = item.preco_centavos
  for (const g of item.grupos) for (const o of g.opcoes) if (opcoes.has(o.id)) v += o.preco_centavos
  return v
}

export interface Titulo {
  nome: string
  /** Tamanho escolhido. Item sem tamanho que leva o nome da opção mostra aqui o que ele é ("Refrigerante lata"). */
  etiqueta: string | null
}

export function tituloDaLinha(item: ItemResolvido, l: Linha): Titulo {
  const grupo = l.grupoNome === null ? undefined : item.grupos.find((g) => g.id === l.grupoNome)
  const nome = grupo ? escolhidas(grupo, l.opcoes)[0]?.nome : undefined
  const tamanhos = item.grupos.filter(ehTamanho)
  const tamanho = tamanhos.flatMap((g) => escolhidas(g, l.opcoes))[0]?.nome ?? null
  return { nome: nome ?? item.nome, etiqueta: tamanho ?? (nome !== undefined && tamanhos.length === 0 ? item.nome : null) }
}

/** O que falta escolher para lançar, pelo nome do grupo. */
export function faltando(item: ItemResolvido, l: Linha): GrupoResolvido[] {
  return gruposQueValem(item, l.opcoes).filter((g) => escolhidas(g, l.opcoes).length < minimoDoGrupo(g))
}

export interface Topico {
  chave: string
  titulo: string
  texto: string
  aviso: string | null
  /** O aviso pede atenção (falta ou passou), e não só informa a conta. */
  alerta: boolean
}

/** Resumo do item recolhido: um tópico por parte, observação sempre por último. */
export function resumo(item: ItemResolvido, l: Linha): Topico[] {
  const topicos: Topico[] = []
  for (const g of gruposDaEdicao(item, l)) {
    const marcadas = escolhidas(g, l.opcoes)
    const n = marcadas.length
    const mais = aMais(g, n)
    const falta = n < minimoDoGrupo(g)
    if (n === 0 && !falta && !ehPrincipal(g)) continue
    const parcial = ehPrincipal(g) && n > 0 && g.max_escolhas !== null && n < g.max_escolhas
    topicos.push({
      chave: g.id,
      titulo: nomeDoGrupo(g),
      texto: n === 0 ? 'nenhuma' : marcadas.map((o) => o.nome).join(', '),
      aviso: falta ? 'falta escolher' : mais > 0 ? `${mais} a mais` : parcial ? `${n} de ${g.max_escolhas}` : null,
      alerta: falta || mais > 0,
    })
  }
  const obs = l.observacao.trim()
  if (obs) topicos.push({ chave: 'obs', titulo: 'Observação', texto: obs, aviso: null, alerta: false })
  return topicos
}

/** Parte da unidade anterior que dá para repetir. `chave` é o id do grupo, ou 'obs'. */
export interface Parte {
  chave: string
  titulo: string
  texto: string
  opcoes: readonly string[]
  observacao: string | null
  /** A unidade nova ainda não tem nada nessa parte. */
  livre: boolean
}

/** O que a última unidade igual (mesmo item e mesmo prato) tinha, separado por parte. */
export function partesDaAnterior(item: ItemResolvido, linhas: readonly Linha[], l: Linha): Parte[] {
  if (l.feito) return []
  const pos = linhas.findIndex((x) => x.chave === l.chave)
  const nome = tituloDaLinha(item, l).nome
  for (const a of linhas.slice(0, Math.max(0, pos)).reverse()) {
    if (a.itemId !== l.itemId || a.grupoNome !== l.grupoNome || tituloDaLinha(item, a).nome !== nome) continue
    const partes: Parte[] = []
    for (const g of gruposDaEdicao(item, l)) {
      const ops = escolhidas(g, a.opcoes).filter((o) => o.disponivel)
      if (ops.length === 0) continue
      partes.push({
        chave: g.id, titulo: nomeDoGrupo(g), texto: ops.map((o) => o.nome).join(', '), opcoes: ops.map((o) => o.id), observacao: null,
        livre: escolhidas(g, l.opcoes).length === 0,
      })
    }
    const obs = a.observacao.trim()
    if (obs) partes.push({ chave: 'obs', titulo: 'Observação', texto: obs, opcoes: [], observacao: obs, livre: l.observacao.trim() === '' })
    if (partes.length > 0) return partes
  }
  return []
}

export function repetirPartes(item: ItemResolvido, l: Linha, partes: readonly Parte[]): Pick<Linha, 'opcoes' | 'observacao'> {
  const opcoes = new Set(l.opcoes)
  let observacao = l.observacao
  for (const p of partes) {
    p.opcoes.forEach((id) => opcoes.add(id))
    if (p.observacao !== null) observacao = p.observacao
  }
  return { opcoes: semSobras(item, opcoes), observacao }
}
