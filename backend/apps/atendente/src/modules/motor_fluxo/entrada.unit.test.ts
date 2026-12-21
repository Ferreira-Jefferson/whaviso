import { describe, expect, it } from 'vitest'
import { normalizarTexto, respostaSimNao } from './entrada'

describe('normalizarTexto', () => {
  it('ignora caixa, acento, pontuação nas pontas e espaços repetidos', () => {
    expect(normalizarTexto('  NÃO!!  ')).toBe('nao')
    expect(normalizarTexto('Pode   confirmar.')).toBe('pode confirmar')
  })
})

describe('respostaSimNao (camada determinística)', () => {
  it.each(['SIM', 'Sim!', 'sim.', '  ok  ', 'Ok', 'POde', 'Pode  confirmar!', '👍 sim'])('"%s" confirma', (t) => {
    expect(respostaSimNao(t)).toBe('sim')
  })
  it.each(['nao', 'NÃO.', 'Não!', 'n', 'Cancelar', 'cancela!!'])('"%s" cancela', (t) => {
    expect(respostaSimNao(t)).toBe('nao')
  })
  it.each([null, '', '   ', 'sim, mas sem cebola', 'simm', 'cofirmo', 'quanto tempo demora?'])('%j não é reconhecido', (t) => {
    expect(respostaSimNao(t)).toBeNull()
  })
})
