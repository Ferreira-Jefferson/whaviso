import { describe, expect, it } from 'vitest'
import { avaliarQuando, MAX_DIAS_ENCOMENDA, textoAntecedencia } from './index'

const agora = new Date('2026-12-21T15:00:00Z')
const emHoras = (h: number) => new Date(agora.getTime() + h * 3_600_000)

describe('avaliarQuando', () => {
  it('recusa horário passado', () => {
    expect(avaliarQuando(emHoras(-1), agora, null)).toEqual({ ok: false, motivo: 'passado' })
  })
  it('recusa além do limite de dias', () => {
    expect(avaliarQuando(emHoras(MAX_DIAS_ENCOMENDA * 24 + 1), agora, null)).toEqual({ ok: false, motivo: 'distante' })
    expect(avaliarQuando(emHoras(MAX_DIAS_ENCOMENDA * 24), agora, null).ok).toBe(true)
  })
  it('recusa antes da antecedência e devolve a primeira hora cheia', () => {
    const r = avaliarQuando(emHoras(5), agora, 48)
    expect(r.ok).toBe(false)
    if (!r.ok && r.motivo === 'antecedencia') expect(r.primeira.toISOString()).toBe('2026-12-23T15:00:00.000Z')
  })
  it('aceita depois da antecedência, e sem antecedência', () => {
    expect(avaliarQuando(emHoras(49), agora, 48).ok).toBe(true)
    expect(avaliarQuando(emHoras(1), agora, null).ok).toBe(true)
    expect(avaliarQuando(emHoras(1), agora, 0).ok).toBe(true)
  })
})

describe('textoAntecedencia', () => {
  it('usa dias quando é múltiplo de 24', () => {
    expect(textoAntecedencia(24)).toBe('1 dia')
    expect(textoAntecedencia(48)).toBe('2 dias')
    expect(textoAntecedencia(5)).toBe('5 horas')
    expect(textoAntecedencia(1)).toBe('1 hora')
  })
})
