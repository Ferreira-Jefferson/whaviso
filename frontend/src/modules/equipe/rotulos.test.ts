import { describe, expect, it } from 'vitest'
import { RESUMO_CARGOS } from './rotulos'

describe('Resumo do cargo de gerente no convite', () => {
  it('o "Não pode" cita as chaves da IA, do WhatsApp e do Pix', () => {
    const gerente = RESUMO_CARGOS.find((r) => r.cargo === 'gerente')!
    const texto = gerente.naoPode.join('; ')
    expect(texto).toMatch(/IA/)
    expect(texto).toMatch(/WhatsApp/)
    expect(texto).toMatch(/Pix/)
  })
})
