// Textos do painel: conta repetida some e o trial diz quanto falta (helena-r10-p3-*).
import { describe, expect, it } from 'vitest'
import { comConta, textoTrial } from './formato'

describe('comConta', () => {
  it('omite o nome da conta quando repete o da loja', () => {
    expect(comConta('Marmitaria da Cida', 'Marmitaria da Cida')).toBe('')
  })
  it('prefixa a conta quando o nome é outro', () => {
    expect(comConta('Grupo Kenji', 'Kenji Sushi')).toBe('Grupo Kenji · ')
  })
})

describe('textoTrial', () => {
  const em = (dias: number) => new Date(Date.now() + dias * 86_400_000 - 60_000).toISOString()
  it('conta os dias que faltam', () => {
    expect(textoTrial(em(3))).toBe('vence em 3 dias')
    expect(textoTrial(em(1))).toBe('vence em 1 dia')
  })
  it('avisa quando já venceu', () => {
    expect(textoTrial(em(-2))).toMatch(/^venceu em /)
  })
})
