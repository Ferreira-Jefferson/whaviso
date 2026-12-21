import { describe, expect, it } from 'vitest'
import { errosDaSemana, nenhumaFaixaAtiva, planoDeGravacao, planoVazio, semanaDoServidor, semanaSugerida } from './semana'

const h = (id: string, dia: number, abre: string, fecha: string, ativo = true) => ({ id, dia_semana: dia, abre, fecha, ativo })

describe('semana de horários', () => {
  it('a sugestão da loja nova abre segunda a sábado e fecha o domingo', () => {
    const s = semanaSugerida()
    for (const d of [1, 2, 3, 4, 5, 6]) expect(s[d]).toEqual([{ abre: '09:00', fecha: '18:00' }])
    expect(s[0]).toEqual([])
  })

  it('detecta sobreposição no mesmo dia, inclusive a que cruza a meia-noite', () => {
    expect(errosDaSemana({ 1: [{ abre: '09:00', fecha: '12:00' }, { abre: '11:00', fecha: '15:00' }] })[1]).toMatch(/se sobrepõe/)
    expect(errosDaSemana({ 1: [{ abre: '18:00', fecha: '02:00' }, { abre: '01:00', fecha: '03:00' }] })[1]).toMatch(/se sobrepõe/)
    expect(errosDaSemana({ 1: [{ abre: '09:00', fecha: '12:00' }, { abre: '12:00', fecha: '15:00' }] })).toEqual({})
  })

  it('barra hora igual e hora incompleta', () => {
    expect(errosDaSemana({ 2: [{ abre: '10:00', fecha: '10:00' }] })[2]).toMatch(/não podem ser iguais/)
    expect(errosDaSemana({ 2: [{ abre: '', fecha: '10:00' }] })[2]).toMatch(/Informe o horário/)
  })

  it('o plano separa desativar, mudar e criar', () => {
    const itens = [h('a', 1, '09:00', '12:00'), h('b', 1, '14:00', '18:00'), h('c', 2, '09:00', '18:00'), h('x', 3, '09:00', '18:00', false)]
    const s = semanaDoServidor(itens)
    expect(planoVazio(planoDeGravacao(itens, s))).toBe(true)
    s[1] = [{ id: 'a', abre: '08:00', fecha: '12:00' }]
    s[2] = []
    s[4] = [{ abre: '10:00', fecha: '20:00' }]
    expect(planoDeGravacao(itens, s)).toEqual({
      desativar: ['b', 'c'],
      mudar: [{ id: 'a', abre: '08:00', fecha: '12:00' }],
      criar: [{ dia_semana: 4, abre: '10:00', fecha: '20:00' }],
    })
  })

  it('loja sem faixa ativa conta como nova', () => {
    expect(nenhumaFaixaAtiva([])).toBe(true)
    expect(nenhumaFaixaAtiva([h('x', 3, '09:00', '18:00', false)])).toBe(true)
    expect(nenhumaFaixaAtiva([h('a', 1, '09:00', '12:00')])).toBe(false)
  })
})
