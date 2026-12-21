import { describe, expect, it } from 'vitest'
import { custoEstimadoCentavos } from './estados'

describe('custoEstimadoCentavos', () => {
  it('multiplica destinatários pelo preço do template', () => {
    expect(custoEstimadoCentavos(120, 38)).toBe(4560)
  })
  it('devolve nulo quando o template não tem preço', () => {
    expect(custoEstimadoCentavos(120, null)).toBeNull()
  })
})
