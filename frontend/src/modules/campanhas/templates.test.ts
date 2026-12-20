import { describe, expect, it } from 'vitest'
import { paraEscolhaDeCampanha } from './templates'

describe('paraEscolhaDeCampanha (patricia-r14 P3)', () => {
  it('lista só template de campanha e tira o prefixo "Camp" do nome', () => {
    const r = paraEscolhaDeCampanha([
      { chave: 'camp.volta_30_dias_r14', nome: 'Camp volta 30 dias r14' },
      { chave: 'motoboy.corrida', nome: 'Corrida motoboy' },
    ])
    expect(r).toEqual([{ chave: 'camp.volta_30_dias_r14', nome: 'Volta 30 dias r14' }])
  })

  it('devolve o acento das palavras comuns (patricia-r15-002)', () => {
    const r = paraEscolhaDeCampanha([{ chave: 'camp.terca_doce_r15', nome: 'Camp terca doce r15' }])
    expect(r[0]?.nome).toBe('Terça doce r15')
  })
})
