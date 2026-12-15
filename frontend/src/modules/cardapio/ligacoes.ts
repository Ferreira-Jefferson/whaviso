// Ajudantes puros da tela de cardapio: ligar grupo de opcoes a item e dias da semana do item.
// Quem decide o que e efetivo e pedivel e o servidor; aqui so se traduz o que o dono marcou
// (caixinhas) para o formato da api (excecoes da categoria e janelas semanais).
import type { ItemResolvido } from '@/shared/contracts/_generated/cardapio'

export interface ExcecaoGrupo {
  grupo_id: string
  incluir: boolean
  ordem: number
}

/**
 * Traduz "quais grupos o item deve ter" em excecoes sobre o que a categoria ja da (heranca).
 * - `considerados`: os grupos que o dono viu e pode ter mexido (as caixinhas da tela).
 * - `existentes`: excecoes atuais do item; as de grupos nao considerados ficam como estao.
 * So devolve excecoes reais: grupo desejado e ja herdado (ou nao desejado e nao herdado) nao gera linha.
 */
export function calcularExcecoes(entrada: {
  herdados: ReadonlySet<string>
  desejados: ReadonlySet<string>
  considerados: readonly string[]
  existentes: readonly ExcecaoGrupo[]
}): ExcecaoGrupo[] {
  const { herdados, desejados, considerados, existentes } = entrada
  const vistos = new Set(considerados)
  const saida: ExcecaoGrupo[] = existentes.filter((e) => !vistos.has(e.grupo_id)).map((e) => ({ ...e }))
  let ordem = saida.reduce((m, e) => Math.max(m, e.ordem + 1), 0)
  for (const id of considerados) {
    const quer = desejados.has(id)
    const herda = herdados.has(id)
    if (quer && !herda) saida.push({ grupo_id: id, incluir: true, ordem: ordem++ })
    else if (!quer && herda) saida.push({ grupo_id: id, incluir: false, ordem: ordem++ })
  }
  return saida
}

/**
 * Reconstroi as excecoes que o item tem hoje a partir do que a tela recebe (a api so devolve os
 * grupos efetivos): grupo acrescentado ao item e excecao `incluir`; grupo da categoria que o item
 * nao tem e excecao de remocao. Serve para o PUT (que substitui tudo) nao apagar o que nao se mexeu.
 */
export function excecoesAtuais(item: Pick<ItemResolvido, 'grupos'>, herdados: readonly string[]): ExcecaoGrupo[] {
  const efetivos = new Set(item.grupos.map((g) => g.id))
  const saida: ExcecaoGrupo[] = []
  for (const g of item.grupos) if (g.origem === 'item') saida.push({ grupo_id: g.id, incluir: true, ordem: g.ordem })
  for (const id of herdados) if (!efetivos.has(id)) saida.push({ grupo_id: id, incluir: false, ordem: saida.length })
  return saida
}

/** Os grupos efetivos de um item (ids), como o servidor resolveu. */
export function gruposDoItem(item: Pick<ItemResolvido, 'grupos'>): string[] {
  return item.grupos.map((g) => g.id)
}

// ------------------------------------------------------------------ dias da semana
export const DIAS_SEMANA = [
  { valor: 0, curto: 'Dom', longo: 'domingo' },
  { valor: 1, curto: 'Seg', longo: 'segunda' },
  { valor: 2, curto: 'Ter', longo: 'terça' },
  { valor: 3, curto: 'Qua', longo: 'quarta' },
  { valor: 4, curto: 'Qui', longo: 'quinta' },
  { valor: 5, curto: 'Sex', longo: 'sexta' },
  { valor: 6, curto: 'Sáb', longo: 'sábado' },
] as const

export interface JanelaSemana {
  dias: number[]
  inicio: string
  fim: string
}
export interface ProgramacaoSemana {
  janelas: JanelaSemana[]
}

/** Dia inteiro: 00:00 ate 24:00 (o fim 24:00 e aceito pela api). */
const DIA_INTEIRO = { inicio: '00:00', fim: '24:00' }

/** Nenhum dia marcado, ou todos os 7, significa "todos os dias" (sem programacao). */
export function programacaoDeDias(dias: readonly number[]): ProgramacaoSemana | null {
  const unicos = [...new Set(dias)].sort((a, b) => a - b)
  if (unicos.length === 0 || unicos.length === 7) return null
  return { janelas: [{ dias: unicos, ...DIA_INTEIRO }] }
}

/**
 * Dias marcados quando a programacao e so "dias inteiros"; `null` quando tem horario especial
 * (feito pela api), que a tela mantem como esta em vez de apagar.
 */
export function diasDaProgramacao(p: ProgramacaoSemana | null): number[] | null {
  if (!p) return []
  const so = p.janelas.length === 1 ? p.janelas[0]! : null
  if (!so || so.inicio !== DIA_INTEIRO.inicio || so.fim !== DIA_INTEIRO.fim) return null
  return [...so.dias].sort((a, b) => a - b)
}

/** Texto curto para o cartao do item: "Só sábado", "Seg, qua e sex", "Horário especial". */
export function rotuloProgramacao(p: ProgramacaoSemana | null): string | null {
  if (!p) return null
  const dias = diasDaProgramacao(p)
  if (dias === null) return 'Horário especial'
  if (dias.length === 0) return null
  const nomes = dias.map((d) => DIAS_SEMANA[d]!)
  if (nomes.length === 1) return `Só ${nomes[0]!.longo}`
  const curtos = nomes.map((n) => n.curto)
  return `${curtos.slice(0, -1).join(', ')} e ${curtos[curtos.length - 1]}`
}
