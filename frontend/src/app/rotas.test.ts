import { describe, it, expect } from 'vitest'
import { ROTAS, chaveDaRota, podeVerRota, rotaDisponivelNaLoja } from './rotas'

const rota = (caminho: string) => {
  const r = ROTAS.find((x) => x.caminho === caminho)
  if (!r) throw new Error(`rota ${caminho} nao existe`)
  return r
}

describe('rotaDisponivelNaLoja (cida-r14: Salão só na loja que atende no salão)', () => {
  it('esconde o Salão quando a loja não atende no salão', () => {
    expect(rotaDisponivelNaLoja(rota('salao'), { atende_salao: false })).toBe(false)
    expect(rotaDisponivelNaLoja(rota('salao'), { atende_salao: true })).toBe(true)
  })

  it('não esconde sem a informação, nem outras rotas', () => {
    expect(rotaDisponivelNaLoja(rota('salao'), {})).toBe(true)
    expect(rotaDisponivelNaLoja(rota('salao'), null)).toBe(true)
    expect(rotaDisponivelNaLoja(rota('pedidos'), { atende_salao: false })).toBe(true)
  })
})

describe('podeVerRota (gate de menu por permissao)', () => {
  it('rota sem gate aparece sempre, com qualquer grade', () => {
    const semGate = { ...rota('conversas'), permissao: undefined, endpoint: undefined }
    expect(podeVerRota(semGate, null)).toBe(true)
    expect(podeVerRota(semGate, new Set())).toBe(true)
    expect(podeVerRota(semGate, new Set(['qualquer:coisa']))).toBe(true)
  })

  it('tania-r7v-20/21: o financeiro só vê no menu o que pode abrir', () => {
    // Grade padrão do cargo financeiro (catalogo.ts). Avaliações não aparece: a api lê com `avaliacoes:ver` (tania-r10-p3-avaliacoes).
    const financeiro = new Set([
      'caixa:ver', 'caixa:gerir', 'relatorios:ver', 'fiscal:ver', 'fiscal:gerir',
      'custos:ver', 'contas_pagar:ver', 'contas_pagar:gerir',
    ])
    const visiveis = ROTAS.filter((r) => podeVerRota(r, financeiro)).map((r) => r.caminho)
    expect(visiveis.sort()).toEqual(['acerto-motoboy', 'caixa', 'contas-a-pagar', 'custos', 'fiscal', 'relatorios'])
  })

  it('marcos-r14: o Dashboard segue a chave que a api exige (pedidos:gerir), não só pedidos:ver', () => {
    expect(podeVerRota(rota('dashboard'), new Set(['pedidos:ver']))).toBe(false)
    // O atendente tem pedidos:gerir e a api abre o Dashboard e o Caixa para ele.
    expect(podeVerRota(rota('dashboard'), new Set(['pedidos:ver', 'pedidos:gerir']))).toBe(true)
  })

  it('o acerto do motoboy tem link próprio, ligado a contas a pagar', () => {
    expect(chaveDaRota(rota('acerto-motoboy'))).toBe('contas_pagar:ver')
    expect(rota('acerto-motoboy').grupo).toBe('financeiro')
  })

  it('estoque abre só com a chave de insumos, que é o que a tela lê', () => {
    expect(podeVerRota(rota('estoque'), new Set(['estoque_itens:ver']))).toBe(false)
    expect(podeVerRota(rota('estoque'), new Set(['estoque_insumos:ver']))).toBe(true)
    expect(podeVerRota(rota('estoque'), new Set(['caixa:ver']))).toBe(false)
  })

  it('rota com gate aparece enquanto a grade ainda nao chegou (granted null)', () => {
    expect(podeVerRota(rota('conversas'), null)).toBe(true)
  })

  it('rota com gate some quando o usuario nao tem a permissao', () => {
    expect(podeVerRota(rota('conversas'), new Set())).toBe(false)
    expect(podeVerRota(rota('conversas'), new Set(['pedidos:ver']))).toBe(false)
  })

  it('rota com gate aparece quando o usuario tem a permissao', () => {
    expect(chaveDaRota(rota('conversas'))).toBe('conversas:ver')
    expect(podeVerRota(rota('conversas'), new Set(['conversas:ver']))).toBe(true)
  })

  it('o mapeamento liga os modulos de atendimento as suas chaves :ver', () => {
    expect(chaveDaRota(rota('pessoas'))).toBe('pessoas:ver')
    expect(chaveDaRota(rota('canais'))).toBe('canais:ver')
    expect(chaveDaRota(rota('llm'))).toBe('ia:ver')
  })
})
