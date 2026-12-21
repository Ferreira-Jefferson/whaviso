import { describe, expect, it } from 'vitest'
import { ALTURA_ROTULO, COLUNAS, DISTANCIA_ENTRE_SAIDAS, LARGURA_CARTAO, LARGURA_MAXIMA_ROTULO, CORPO_MINIMO_NA_TELA, MINIMAPA, PASSO_X, VAO_ENTRE_CARTOES, posicaoRotulo, TAMANHO_ROTULO_SAIDA, ZOOM_MINIMO_LEGIVEL, posicoesDoMapa } from './layout'

const linha = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `n${i}`, posicao: { x: i * 220, y: 0 } }))

describe('posicoesDoMapa', () => {
  it('quebra 7 etapas na mesma linha em fileiras', () => {
    const p = posicoesDoMapa(linha(7))
    const ys = new Set([...p.values()].map((v) => v.y))
    expect(ys.size).toBe(Math.ceil(7 / COLUNAS))
    expect(Math.max(...[...p.values()].map((v) => v.x))).toBeLessThan(COLUNAS * 300)
  })
  it('respeita posições que a pessoa já arrumou', () => {
    const nodes = linha(7)
    nodes[2]!.posicao.y = 90
    const p = posicoesDoMapa(nodes)
    expect(p.get('n6')).toEqual({ x: 6 * 220, y: 0 })
  })
  it('não mexe em mapa pequeno', () => {
    const p = posicoesDoMapa(linha(COLUNAS))
    expect(p.get(`n${COLUNAS - 1}`)).toEqual({ x: (COLUNAS - 1) * 220, y: 0 })
  })
  it('zoom mínimo do fit é legível', () => {
    expect(ZOOM_MINIMO_LEGIVEL).toBeGreaterThanOrEqual(0.7)
  })
  it('rótulo das saídas e minimapa não ficam ilegíveis nem cobrem os nós', () => {
    expect(TAMANHO_ROTULO_SAIDA).toBeGreaterThanOrEqual(13)
    expect(MINIMAPA.width).toBeLessThanOrEqual(120)
    expect(MINIMAPA.height).toBeLessThanOrEqual(80)
  })

  it('o rótulo na tela, no zoom mínimo do fit, passa de 11 px', () => {
    expect(TAMANHO_ROTULO_SAIDA * ZOOM_MINIMO_LEGIVEL).toBeGreaterThanOrEqual(CORPO_MINIMO_NA_TELA)
  })
  it('o vão entre cartões comporta "Adicionar mais" no tamanho do rótulo', () => {
    expect(VAO_ENTRE_CARTOES).toBe(PASSO_X - LARGURA_CARTAO)
    // "Adicionar mais" em 16 px mede ~125 px mais 12 px de padding.
    expect(LARGURA_MAXIMA_ROTULO).toBeGreaterThanOrEqual(137)
  })
  it('o rótulo fica dentro do vão à direita da saída de origem', () => {
    const origem = { x: 224, y: 100 }
    const pos = posicaoRotulo(origem)
    expect(pos.x).toBeGreaterThanOrEqual(origem.x)
    expect(pos.x + LARGURA_MAXIMA_ROTULO).toBeLessThanOrEqual(origem.x + VAO_ENTRE_CARTOES)
    expect(pos.y).toBe(origem.y)
  })
  it('rótulos de saídas do mesmo cartão não se sobrepõem', () => {
    const a = posicaoRotulo({ x: 224, y: 100 })
    const b = posicaoRotulo({ x: 224, y: 100 + DISTANCIA_ENTRE_SAIDAS })
    expect(b.y - a.y).toBeGreaterThanOrEqual(ALTURA_ROTULO)
  })
})
