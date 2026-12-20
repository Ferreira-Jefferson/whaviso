import { describe, expect, it } from 'vitest'
import { COLUNAS, MINIMAPA, TAMANHO_ROTULO_SAIDA, ZOOM_MINIMO_LEGIVEL, posicoesDoMapa } from './layout'

const linha = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `n${i}`, posicao: { x: i * 220, y: 0 } }))

describe('posicoesDoMapa', () => {
  it('quebra 7 etapas na mesma linha em fileiras', () => {
    const p = posicoesDoMapa(linha(7))
    const ys = new Set([...p.values()].map((v) => v.y))
    expect(ys.size).toBe(3)
    expect(Math.max(...[...p.values()].map((v) => v.x))).toBeLessThan(COLUNAS * 300)
  })
  it('respeita posições que a pessoa já arrumou', () => {
    const nodes = linha(7)
    nodes[2]!.posicao.y = 90
    const p = posicoesDoMapa(nodes)
    expect(p.get('n6')).toEqual({ x: 6 * 220, y: 0 })
  })
  it('não mexe em mapa pequeno', () => {
    const p = posicoesDoMapa(linha(3))
    expect(p.get('n2')).toEqual({ x: 440, y: 0 })
  })
  it('zoom mínimo do fit é legível', () => {
    expect(ZOOM_MINIMO_LEGIVEL).toBeGreaterThanOrEqual(0.7)
  })
  it('rótulo das saídas e minimapa não ficam ilegíveis nem cobrem os nós', () => {
    expect(TAMANHO_ROTULO_SAIDA).toBeGreaterThanOrEqual(13)
    expect(MINIMAPA.width).toBeLessThanOrEqual(120)
    expect(MINIMAPA.height).toBeLessThanOrEqual(80)
  })
})
