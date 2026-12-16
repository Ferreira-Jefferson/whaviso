import { describe, expect, it } from 'vitest'
import { avaliarQuando, formatarQuando, lerQuando, textoAntecedencia } from './encomenda'

const AGORA = new Date('2026-12-16T15:00:00Z') // quarta, 12:00 em São Paulo

function quando(t: string): string {
  const r = lerQuando(t, AGORA)
  if (!r.ok) throw new Error(r.motivo)
  return r.quando.toISOString()
}

describe('lerQuando', () => {
  it('lê dia/mês com hora em vários formatos (UTC-3)', () => {
    expect(quando('20/12 às 15h')).toBe('2026-12-20T18:00:00.000Z')
    expect(quando('20/12 15:30')).toBe('2026-12-20T18:30:00.000Z')
    expect(quando('dia 20/12/2026 as 9h15')).toBe('2026-12-20T12:15:00.000Z')
    expect(quando('20/12 às 15')).toBe('2026-12-20T18:00:00.000Z')
  })
  it('lê amanhã, depois de amanhã e hoje', () => {
    expect(quando('Amanhã às 10h')).toBe('2026-12-17T13:00:00.000Z')
    expect(quando('depois de amanhã 8:00')).toBe('2026-12-18T11:00:00.000Z')
    expect(quando('hoje 18h')).toBe('2026-12-16T21:00:00.000Z')
  })
  it('data sem ano que já passou vai para o ano seguinte', () => {
    expect(quando('05/01 10h')).toBe('2027-01-05T13:00:00.000Z')
  })
  it('recusa o que não dá para ler', () => {
    expect(lerQuando('20/12', AGORA)).toEqual({ ok: false, motivo: 'sem_hora' })
    expect(lerQuando('às 15h', AGORA)).toEqual({ ok: false, motivo: 'sem_data' })
    expect(lerQuando('31/02 10h', AGORA)).toEqual({ ok: false, motivo: 'invalida' })
    expect(lerQuando('20/12 25h', AGORA)).toEqual({ ok: false, motivo: 'invalida' })
  })
})

describe('avaliarQuando', () => {
  const em = (h: number) => new Date(AGORA.getTime() + h * 3_600_000)
  it('47h59 é recusada e 48h01 passa, como na api', () => {
    expect(avaliarQuando(em(47.98), AGORA, 48).ok).toBe(false)
    expect(avaliarQuando(em(48.02), AGORA, 48)).toEqual({ ok: true })
  })
  it('na recusa por antecedência devolve a primeira hora cheia possível', () => {
    const r = avaliarQuando(em(10), AGORA, 48)
    expect(r).toMatchObject({ ok: false, motivo: 'antecedencia' })
    if (!r.ok && r.motivo === 'antecedencia') expect(formatarQuando(r.primeira)).toBe('18/12 às 12h')
  })
  it('recusa passado e mais de 30 dias; sem antecedência aceita o futuro', () => {
    expect(avaliarQuando(em(-1), AGORA, null)).toEqual({ ok: false, motivo: 'passado' })
    expect(avaliarQuando(em(24 * 31), AGORA, null)).toEqual({ ok: false, motivo: 'distante' })
    expect(avaliarQuando(em(2), AGORA, null)).toEqual({ ok: true })
  })
})

describe('textos', () => {
  it('formata hora com e sem minutos', () => {
    expect(formatarQuando(new Date('2026-12-20T18:30:00Z'))).toBe('20/12 às 15h30')
  })
  it('antecedência em dias quando fecha dias', () => {
    expect(textoAntecedencia(48)).toBe('2 dias')
    expect(textoAntecedencia(24)).toBe('1 dia')
    expect(textoAntecedencia(6)).toBe('6 horas')
  })
})
