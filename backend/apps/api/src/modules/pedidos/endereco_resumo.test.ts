import { describe, expect, it } from 'vitest'
import { montarResumoEndereco, ruaJaTemBairro } from './endereco_resumo'

describe('montarResumoEndereco', () => {
  it('não repete o bairro que já termina a rua, sem acento nem maiúscula', () => {
    expect(montarResumoEndereco('Rua Doutor Zuquim, 100, Limão', 'Limão')).toBe('Rua Doutor Zuquim, 100, Limão')
    expect(montarResumoEndereco('Rua Doutor Zuquim, 100, limao', 'LIMÃO')).toBe('Rua Doutor Zuquim, 100, limao')
    expect(montarResumoEndereco('Rua A - Centro', 'centro')).toBe('Rua A - Centro')
  })
  it('junta o bairro quando a rua não o traz', () => {
    expect(montarResumoEndereco('Rua A, 10', 'Centro')).toBe('Rua A, 10 · Centro')
    expect(montarResumoEndereco('Rua do Centro Velho, 10', 'Centro')).toBe('Rua do Centro Velho, 10 · Centro')
  })
  it('trata bairro ou rua vazios', () => {
    expect(montarResumoEndereco('Rua A, 10', null)).toBe('Rua A, 10')
    expect(montarResumoEndereco(null, 'Centro')).toBeNull()
    expect(ruaJaTemBairro('Rua A', '  ')).toBe(false)
  })
})
