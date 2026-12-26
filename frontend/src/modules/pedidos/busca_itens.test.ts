import { describe, expect, it } from 'vitest'
import type { GrupoResolvido, ItemResolvido } from '@/shared/contracts/_generated/cardapio'
import { buscarItens, type ItemDaBusca } from './busca_itens'
import {
  aMais, alternar, faltando, gruposDaEdicao, nomeDoGrupo, partesDaAnterior, precoUnitario, repetirPartes, resumo, tituloDaLinha, type Linha,
} from './itens_pedido'

let seq = 0
type Op = string | [string, number]
function grupo(nome: string, tipo: GrupoResolvido['tipo'], min: number, max: number | null, ops: Op[], extra: Partial<GrupoResolvido> = {}): GrupoResolvido {
  const id = `g:${nome}`
  return {
    id, nome, tipo, obrigatorio: min > 0, min_escolhas: min, max_escolhas: max, aplica_a_opcao_id: null, ordem: 0, origem: 'item',
    opcoes: ops.map((o, i) => {
      const [n, v] = typeof o === 'string' ? [o, 0] : o
      return { id: `${id}:${n}`, grupo_id: id, nome: n, preco_centavos: v, padrao: false, ativo: true, esgotado_ate: null, ordem: i, disponivel: true }
    }),
    ...extra,
  }
}
function item(nome: string, preco: number, grupos: GrupoResolvido[]): ItemResolvido {
  return {
    id: `i:${nome}`, categoria_id: 'c', nome, descricao: null, preco_centavos: preco, imagem_url: null, sugerivel: false, so_encomenda: false,
    programacao: null, ativo: true, esgotado_ate: null, ordem: ++seq, disponivel: true, excecoes: [], pedivel: true, grupos,
  }
}
const GUA = grupo('Guarnições (até 2)', 'customizado', 0, 2, ['Farofa', 'Batata frita', 'Batata palha', 'Polenta cremosa'])
const ADI = grupo('Adicionais', 'adicional', 0, null, [['Ovo frito', 300], ['Salada P', 1000]])
const especial = item('Marmita especial', 0, [
  grupo('Tamanho', 'tamanho', 1, 1, [['P', 2200], ['M', 2400]]),
  grupo('Mistura', 'customizado', 1, 1, ['Bife à parmegiana', 'Parmegiana de frango', 'Frango à milanesa com ovo frito']), GUA, ADI,
])
const lata = item('Refrigerante lata', 950, [grupo('Sabor', 'customizado', 1, 1, ['Coca-Cola', 'Laranja'])])
const doisLitros = item('Coca-Cola 2 litros', 1800, [])
const burger = item('X-salada', 2000, [grupo('Tirar', 'adicional', 0, null, ['Sem cebola', 'Sem tomate']), grupo('Acrescentar', 'adicional', 0, null, [['Bacon', 500]])])
const CARDAPIO: ItemDaBusca[] = [
  { item: especial, categoria: 'Marmitas' }, { item: lata, categoria: 'Bebidas' }, { item: doisLitros, categoria: 'Bebidas' }, { item: burger, categoria: 'Lanches' },
]
const nomes = (q: string) => buscarItens(CARDAPIO, q).map((a) => `${a.nome} | ${a.apoio}`)

describe('busca do Novo pedido', () => {
  it('acha o prato que é opção de um item, com e sem acento ou letra trocada', () => {
    expect(nomes('parmegiana')).toEqual(['Parmegiana de frango | Marmita especial', 'Bife à parmegiana | Marmita especial'])
    expect(nomes('parmejiana de frango')[0]).toBe('Parmegiana de frango | Marmita especial')
    expect(nomes('coca')).toEqual(['Coca-Cola | Refrigerante lata', 'Coca-Cola 2 litros | Bebidas'])
    expect(nomes('coca lata')).toEqual(['Coca-Cola | Refrigerante lata'])
    expect(nomes('coca 2 litros')[0]).toBe('Coca-Cola 2 litros | Bebidas')
    expect(nomes('xyzw')).toEqual([])
  })

  it('entende quantidade, tamanho e escolhas do texto', () => {
    const [a] = buscarItens(CARDAPIO, '2 parmegiana de frango M com farofa e batata frita')
    expect([a?.nome, a?.quantidade, a?.tamanho?.nome, a?.opcoes.map((o) => o.nome)]).toEqual(['Parmegiana de frango', 2, 'M', ['Farofa', 'Batata frita']])
    const [x] = buscarItens(CARDAPIO, 'x-salada sem cebola com bacon')
    expect([x?.nome, x?.opcoes.map((o) => o.nome)]).toEqual(['X-salada', ['Sem cebola', 'Bacon']])
  })

  it('palavra que serve a duas opções não escolhe por conta própria', () => {
    const [a] = buscarItens(CARDAPIO, 'parmegiana de frango batata')
    expect([a?.nome, a?.opcoes]).toEqual(['Parmegiana de frango', []])
  })

  it('sem texto traz o cardápio na ordem', () => {
    expect(nomes('')).toEqual(['Marmita especial | Marmitas', 'Refrigerante lata | Bebidas', 'Coca-Cola 2 litros | Bebidas', 'X-salada | Lanches'])
  })
})

describe('item do pedido', () => {
  const op = (g: string, n: string) => `g:${g}:${n}`
  const base: Linha = {
    chave: 1, itemId: especial.id, grupoNome: 'g:Mistura', quantidade: 1, observacao: '', feito: false,
    opcoes: new Set([op('Mistura', 'Parmegiana de frango'), op('Tamanho', 'M')]),
  }

  it('título é o prato com a etiqueta do tamanho; sem tamanho, a etiqueta diz o que é', () => {
    expect(tituloDaLinha(especial, base)).toEqual({ nome: 'Parmegiana de frango', etiqueta: 'M' })
    expect(tituloDaLinha(lata, { ...base, itemId: lata.id, grupoNome: 'g:Sabor', opcoes: new Set([op('Sabor', 'Coca-Cola')]) })).toEqual({ nome: 'Coca-Cola', etiqueta: 'Refrigerante lata' })
    expect(nomeDoGrupo(GUA)).toBe('Guarnições')
    expect(gruposDaEdicao(especial, base).map((g) => g.nome)).toEqual(['Guarnições (até 2)', 'Adicionais'])
  })

  it('terceira guarnição entra e vira aviso, sem mudar o preço', () => {
    let ops: ReadonlySet<string> = base.opcoes
    for (const n of ['Farofa', 'Batata frita', 'Polenta cremosa']) ops = alternar(especial, ops, GUA, op('Guarnições (até 2)', n))
    expect(aMais(GUA, 3)).toBe(1)
    expect(resumo(especial, { ...base, opcoes: ops })[0]).toMatchObject({ titulo: 'Guarnições', aviso: '1 a mais', alerta: true })
    expect(precoUnitario(especial, ops)).toBe(2400)
  })

  it('repete só a parte escolhida da anterior, e nada depois de concluído', () => {
    const a: Linha = { ...base, observacao: 'sem feijão', opcoes: new Set([...base.opcoes, op('Guarnições (até 2)', 'Farofa'), op('Adicionais', 'Ovo frito')]) }
    const nova: Linha = { ...base, chave: 2 }
    const partes = partesDaAnterior(especial, [a, nova], nova)
    expect(partes.map((p) => [p.titulo, p.texto, p.livre])).toEqual([['Guarnições', 'Farofa', true], ['Adicionais', 'Ovo frito', true], ['Observação', 'sem feijão', true]])
    const so = { ...nova, ...repetirPartes(especial, nova, partes.slice(0, 1)) }
    expect(resumo(especial, so).map((t) => t.texto)).toEqual(['Farofa'])
    expect(partesDaAnterior(especial, [a, so], so).map((p) => p.livre)).toEqual([false, true, true])
    expect(resumo(especial, { ...nova, ...repetirPartes(especial, nova, partes) })).toEqual(resumo(especial, a))
    expect(partesDaAnterior(especial, [a, { ...nova, feito: true }], { ...nova, feito: true })).toEqual([])
    const outroPrato: Linha = { ...nova, opcoes: new Set([op('Mistura', 'Bife à parmegiana')]) }
    expect(partesDaAnterior(especial, [a, outroPrato], outroPrato)).toEqual([])
  })

  it('trocar o tamanho tira o adicional que era só do outro, e diz o que falta', () => {
    const preso = grupo('Borda', 'adicional', 0, 1, ['Catupiry'], { aplica_a_opcao_id: op('Tamanho', 'M') })
    const it2 = item('Pizza', 0, [especial.grupos[0]!, preso])
    const comBorda = new Set([op('Tamanho', 'M'), op('Borda', 'Catupiry')])
    expect([...alternar(it2, comBorda, it2.grupos[0]!, op('Tamanho', 'P'))]).toEqual([op('Tamanho', 'P')])
    expect(faltando(especial, { ...base, opcoes: new Set() }).map((g) => g.nome)).toEqual(['Tamanho', 'Mistura'])
  })
})
