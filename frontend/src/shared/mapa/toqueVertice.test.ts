import { describe, expect, it } from 'vitest'
import { verticeTocado } from './toqueVertice'

const vertices = [
  { x: 100, y: 100 },
  { x: 118, y: 100 },
]

describe('verticeTocado', () => {
  it('toque no centro ou na borda do desenho escolhe o vértice', () => {
    expect(verticeTocado({ x: 100, y: 100 }, vertices)).toBe(0)
    expect(verticeTocado({ x: 89, y: 100 }, vertices)).toBe(0)
  })

  it('toque na margem de arrasto não escolhe vértice (o mapa adiciona um ponto)', () => {
    expect(verticeTocado({ x: 84, y: 100 }, vertices)).toBeNull()
    expect(verticeTocado({ x: 100, y: 112 }, vertices)).toBeNull()
  })

  it('com desenhos sobrepostos, vale o vértice mais próximo do toque', () => {
    expect(verticeTocado({ x: 110, y: 100 }, vertices)).toBe(1)
    expect(verticeTocado({ x: 108, y: 100 }, vertices)).toBe(0)
  })
})
