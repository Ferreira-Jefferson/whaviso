// Importacao manual do cardapio: le texto colado (ou CSV) e monta o mesmo LOTE da importacao por
// foto, sem chave de IA. Uma linha por item: nome, preco e categoria (opcional), separados por
// tab, ponto e virgula ou barra vertical. Virgula separa colunas so quando o preco usa ponto.
import type { CardapioLote } from '@/shared/contracts/_generated/cardapio_importacao'

export const CATEGORIA_PADRAO = 'Geral'
const LIMITE_NOME = 80
const LIMITE_CENTAVOS = 2_000_000_000

export interface ResultadoTexto {
  lote: CardapioLote
  itens: number
  /** Linhas que nao entraram, com o motivo em portugues (numero da linha de 1 em diante). */
  avisos: string[]
}

/** "R$ 12,50", "12.50", "1.250,00" ou "12" viram centavos. Devolve null se nao for preco. */
export function precoParaCentavos(bruto: string): number | null {
  let t = bruto.replace(/R\$/gi, '').replace(/\s/g, '')
  if (!/^\d[\d.,]*$/.test(t)) return null
  const ultVirg = t.lastIndexOf(',')
  const ultPonto = t.lastIndexOf('.')
  if (ultVirg >= 0 && ultPonto >= 0) {
    // O ultimo separador e o decimal; o outro e de milhar.
    t = ultVirg > ultPonto ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  } else if (ultVirg >= 0) {
    t = t.replace(',', '.')
  } else if (ultPonto >= 0 && /^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, '') // "1.250" = mil duzentos e cinquenta
  }
  const n = Number(t)
  if (!Number.isFinite(n)) return null
  const c = Math.round(n * 100)
  return c >= 0 && c <= LIMITE_CENTAVOS ? c : null
}

function dividir(linha: string): string[] {
  if (linha.includes('\t')) return linha.split('\t')
  if (linha.includes(';')) return linha.split(';')
  if (linha.includes('|')) return linha.split('|')
  return linha.split(',')
}

const ehCabecalho = (c: string[]) =>
  /^(nome|item|produto)$/i.test(c[0]?.trim() ?? '') && precoParaCentavos(c[1] ?? '') === null

export function lerTexto(texto: string): ResultadoTexto {
  const avisos: string[] = []
  const porCategoria = new Map<string, CardapioLote['categorias'][number]>()
  let itens = 0
  texto.split(/\r?\n/).forEach((bruta, i) => {
    const linha = bruta.trim()
    if (!linha) return
    const cols = dividir(linha).map((c) => c.trim().replace(/^"(.*)"$/, '$1'))
    if (i === 0 && ehCabecalho(cols)) return
    const n = i + 1
    const nome = cols[0] ?? ''
    if (!nome) return void avisos.push(`Linha ${n}: falta o nome do item.`)
    if (nome.length > LIMITE_NOME) return void avisos.push(`Linha ${n}: o nome passa de ${LIMITE_NOME} letras.`)
    const preco = precoParaCentavos(cols[1] ?? '')
    if (preco === null) return void avisos.push(`Linha ${n}: o preço de "${nome}" não é um valor válido. Exemplo: 12,50.`)
    const cat = (cols[2] ?? '').slice(0, LIMITE_NOME) || CATEGORIA_PADRAO
    let c = porCategoria.get(cat.toLowerCase())
    if (!c) {
      c = { nome: cat, descricao: null, itens: [] }
      porCategoria.set(cat.toLowerCase(), c)
    }
    c.itens.push({ nome, descricao: null, preco_centavos: preco, grupos: [] })
    itens += 1
  })
  return { lote: { categorias: [...porCategoria.values()] }, itens, avisos }
}
