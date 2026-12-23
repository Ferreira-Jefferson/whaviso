import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn com os nomes do index.css', () => {
  it('tamanho próprio não apaga a cor do texto', () => {
    expect(cn('text-miudo', 'text-ambar-texto')).toBe('text-miudo text-ambar-texto')
  })
  it('o último tamanho e a última sombra vencem', () => {
    expect(cn('text-sm', 'text-mini')).toBe('text-mini')
    expect(cn('shadow-janela', 'shadow-cartao')).toBe('shadow-cartao')
  })
  it('o raio passado por último vence o raio de base da peça', () => {
    expect(cn('rounded-pill', 'rounded-card')).toBe('rounded-card')
    expect(cn('rounded-input', 'rounded-pill')).toBe('rounded-pill')
  })
})
