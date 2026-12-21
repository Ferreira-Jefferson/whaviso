// Tema 31: "Acabou hoje" é dado (esgotado_ate), sem job: o item volta sozinho depois do fim do dia em São Paulo.
import { describe, expect, it } from 'vitest'
import { resolverEsgotado } from './service'
import { estaDisponivel } from './resolvedor'

describe('Acabou hoje', () => {
  it('fica indisponível à noite e volta na manhã seguinte, sem job', () => {
    const noite = new Date('2026-12-21T23:30:00-03:00')
    const ate = resolverEsgotado({ esgotado_hoje: true }, noite)
    expect(ate).toBeInstanceOf(Date)
    const item = { ativo: true, esgotado_ate: ate as Date }
    expect(estaDisponivel(item, noite)).toBe(false)
    expect(estaDisponivel(item, new Date('2026-12-22T00:30:00-03:00'))).toBe(true)
    expect(estaDisponivel(item, new Date('2026-12-22T08:00:00-03:00'))).toBe(true)
  })

  it('Desligar até eu religar não volta no dia seguinte', () => {
    const item = { ativo: false, esgotado_ate: null }
    expect(estaDisponivel(item, new Date('2026-12-23T08:00:00-03:00'))).toBe(false)
  })
})
