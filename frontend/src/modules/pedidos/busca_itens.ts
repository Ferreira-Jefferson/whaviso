// Busca do Novo pedido: quem atende escreve o que o cliente falou ("2 parmegiana m com farofa") e a lista
// traz o prato, com quantidade, tamanho e escolhas já entendidos. O prato pode ser um item do cardápio ou
// uma opção dentro dele (a mistura da marmita, o sabor do refrigerante).
import type { GrupoResolvido, ItemResolvido } from '@/shared/contracts/_generated/cardapio'
import { disponiveis, ehTamanho, minimoDoGrupo, type Opcao } from './itens_pedido'

export interface ItemDaBusca {
  item: ItemResolvido
  categoria: string
}

export interface Achado {
  chave: string
  item: ItemResolvido
  nome: string
  /** Onde o prato está: o item (quando o nome vem de uma opção) ou a categoria. */
  apoio: string
  /** Grupo e opção que dão nome ao prato, quando ele é uma opção do item. */
  grupoNome: string | null
  opcaoNome: Opcao | null
  quantidade: number
  /** Escolhas entendidas do texto, sem o tamanho e sem a opção do nome. */
  opcoes: Opcao[]
  tamanho: Opcao | null
}

const VAZIAS = new Set('a o as os de da do das dos com e uma um uns umas pra para por favor quero queria manda me ve mais'.split(' '))
const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 }
const APELIDOS: Record<string, readonly string[]> = {
  p: ['pequena', 'pequeno'], m: ['media', 'medio'], g: ['grande'],
  pequena: ['p', 'pequeno'], media: ['m', 'medio'], grande: ['g'], pequeno: ['p', 'pequena'], medio: ['m', 'media'],
}

const limpo = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** Palavras sem acento, com "500 ml" e "2 litros" juntos. */
export const palavras = (s: string): string[] =>
  limpo(s).replace(/(\d+) (ml|litros?|l)\b/g, (_t, n: string, m: string) => n + (m.startsWith('l') ? 'l' : m)).split(' ').filter(Boolean)

/** Uma letra trocada, sobrando ou faltando no começo da palavra. */
function quase(alvo: string, w: string): boolean {
  const a = alvo.slice(0, w.length + 1)
  let i = 0
  let j = 0
  let erros = 0
  while (i < a.length && j < w.length) {
    if (a[i] === w[j]) { i++; j++; continue }
    if (++erros > 1) return false
    if (a.length > w.length) i++
    else if (w.length > a.length) j++
    else { i++; j++ }
  }
  return erros + (a.length - i) + (w.length - j) <= 1
}

const casa = (alvo: readonly string[], w: string): boolean =>
  alvo.some((a) => a === w || (w.length > 1 && a.startsWith(w)) || (w.length > 4 && a.length > 3 && (w === `${a}s` || quase(a, w))))

const ehTamanhoDe = (o: Opcao, w: string): boolean => {
  const nome = palavras(o.nome).join('')
  return nome === w || (w.length > 2 && nome.startsWith(w)) || (APELIDOS[nome] ?? []).includes(w)
}

/** Grupo de escolha única e obrigatória: cada opção pode ser o nome que o cliente fala. */
const daNome = (g: GrupoResolvido): boolean =>
  !ehTamanho(g) && g.aplica_a_opcao_id === null && g.max_escolhas === 1 && minimoDoGrupo(g) === 1

interface Leitura {
  usa: number
  /** null: combina com mais de uma opção ("batata"), então não escolhe por conta própria. */
  opcao: Opcao | null
}

function lerOpcao(grupos: readonly GrupoResolvido[], ws: readonly string[], i: number): Leitura | null {
  if ((ws[i] ?? '').length < 3) return null
  let melhor: Leitura | null = null
  let maisCertas = 0
  for (const g of grupos) {
    for (const o of disponiveis(g)) {
      const nome = palavras(o.nome)
      if (nome[0] === 'sem' && ws[i] !== 'sem') continue
      let usa = 0
      let certas = 0
      for (let w = ws[i]; w !== undefined; w = ws[i + usa]) {
        const liga = usa > 0 && VAZIAS.has(w)
        if (!liga && !casa(nome, w)) break
        if (!liga) certas++
        usa++
      }
      // "com" no fim da leitura é ligação com o que vem depois, não parte da opção.
      while (usa > 0 && VAZIAS.has(ws[i + usa - 1] ?? '')) usa--
      if (certas === 0 || (nome[0] === 'sem' && certas < 2)) continue
      if (certas > maisCertas) {
        maisCertas = certas
        melhor = { usa, opcao: o }
      } else if (certas === maisCertas) melhor = { usa, opcao: null }
    }
  }
  return melhor
}

interface Candidato {
  item: ItemResolvido
  nome: string
  apoio: string
  grupo: GrupoResolvido | null
  opcao: Opcao | null
}

function candidatos({ item, categoria }: ItemDaBusca): Candidato[] {
  const pratos = item.grupos.filter(daNome).flatMap((grupo) =>
    disponiveis(grupo).map((opcao): Candidato => ({ item, nome: opcao.nome, apoio: item.nome, grupo, opcao })),
  )
  return [{ item, nome: item.nome, apoio: categoria, grupo: null, opcao: null }, ...pratos]
}

function avaliar(c: Candidato, categoria: string, ws: readonly string[]): { pontos: number; opcoes: Opcao[]; tamanho: Opcao | null } | null {
  const nome = palavras(c.nome)
  const lugar = [...palavras(c.item.nome), ...palavras(categoria)]
  const tamanhos = c.item.grupos.filter(ehTamanho).flatMap(disponiveis)
  const outros = c.item.grupos.filter((g) => !ehTamanho(g) && g.id !== c.grupo?.id && (c.grupo !== null || !daNome(g)))
  const opcoes: Opcao[] = []
  let tamanho: Opcao | null = null
  let pontos = 0
  let noNome = 0
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i] ?? ''
    if (casa(nome, w)) { pontos += nome[0]?.startsWith(w) ? 4 : 3; noNome++; continue }
    const t = tamanhos.find((o) => ehTamanhoDe(o, w))
    if (t) { tamanho = t; pontos += 1; continue }
    if (VAZIAS.has(w)) continue
    const lida = lerOpcao(outros, ws, i)
    if (lida) {
      if (lida.opcao && !opcoes.some((o) => o.id === lida.opcao?.id)) opcoes.push(lida.opcao)
      pontos += 2
      i += lida.usa - 1
      continue
    }
    if (casa(lugar, w)) { pontos += 1; if (c.opcao === null) noNome++; continue }
    // Última palavra ainda sendo escrita.
    if (w.length === 1 && i === ws.length - 1 && nome.some((x) => x.startsWith(w))) { pontos += 1; noNome++; continue }
    return null
  }
  return noNome > 0 ? { pontos, opcoes, tamanho } : null
}

/** Sem texto, traz os itens na ordem do cardápio. */
export function buscarItens(itens: readonly ItemDaBusca[], texto: string, limite = 8): Achado[] {
  let ws = palavras(texto)
  let quantidade = 1
  const primeira = ws[0]
  if (ws.length > 1 && primeira !== undefined) {
    const n = /^\d{1,2}$/.test(primeira) ? Number(primeira) : NUMEROS[primeira]
    if (n !== undefined && n >= 1) { quantidade = n; ws = ws.slice(1) }
  }
  if (ws.length === 0) {
    return itens.map(({ item, categoria }) => ({
      chave: item.id, item, nome: item.nome, apoio: categoria, grupoNome: null, opcaoNome: null, quantidade: 1, opcoes: [], tamanho: null,
    }))
  }
  const achados: Array<Achado & { pontos: number }> = []
  for (const i of itens) {
    for (const c of candidatos(i)) {
      const r = avaliar(c, i.categoria, ws)
      if (!r) continue
      achados.push({
        chave: c.opcao ? `${c.item.id}:${c.opcao.id}` : c.item.id, item: c.item, nome: c.nome, apoio: c.apoio,
        grupoNome: c.grupo?.id ?? null, opcaoNome: c.opcao, quantidade, opcoes: r.opcoes, tamanho: r.tamanho, pontos: r.pontos,
      })
    }
  }
  // sort estável: empate fica na ordem do cardápio.
  return achados.sort((a, b) => b.pontos - a.pontos).slice(0, limite)
}
