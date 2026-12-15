import { describe, expect, it } from 'vitest'
import { avisoParcial, SEM_CUSTO, textoCusto, textoLucro } from './custo'

describe('custo e lucro nas vendas', () => {
  it('sem ficha mostra "sem custo cadastrado" no custo e no lucro, nunca um valor', () => {
    const l = { custo_centavos: null, lucro_centavos: null, quantidade_sem_custo: 2 }
    expect(textoCusto(l)).toBe(SEM_CUSTO)
    expect(textoLucro(l)).toBe(SEM_CUSTO)
    expect(avisoParcial(l)).toBeNull()
  })

  it('com custo conhecido mostra custo e lucro em reais', () => {
    const l = { custo_centavos: 3000, lucro_centavos: 27000, quantidade_sem_custo: 0 }
    expect(textoCusto(l)).toContain('30,00')
    expect(textoLucro(l)).toContain('270,00')
    expect(avisoParcial(l)).toBeNull()
  })

  it('avisa quando parte das unidades ficou sem custo', () => {
    const l = { custo_centavos: 1000, lucro_centavos: 9000, quantidade_sem_custo: 1 }
    expect(avisoParcial(l)).toBe('1 unidade sem custo cadastrado ficou fora do custo e do lucro')
    expect(avisoParcial({ ...l, quantidade_sem_custo: 3 })).toContain('3 unidades')
  })
})
