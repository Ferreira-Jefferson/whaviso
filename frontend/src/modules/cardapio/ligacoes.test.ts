import { describe, expect, it } from 'vitest'
import {
  calcularExcecoes,
  excecoesAtuais,
  diasDaProgramacao,
  programacaoDeDias,
  rotuloProgramacao,
} from './ligacoes'

const set = (...ids: string[]) => new Set(ids)

describe('calcularExcecoes', () => {
  it('grupo marcado que a categoria nao tem vira excecao incluir=true', () => {
    const r = calcularExcecoes({ herdados: set(), desejados: set('g1'), considerados: ['g1', 'g2'], existentes: [] })
    expect(r).toEqual([{ grupo_id: 'g1', incluir: true, ordem: 0 }])
  })

  it('grupo herdado e mantido nao gera excecao; herdado e desmarcado vira incluir=false', () => {
    const manter = calcularExcecoes({ herdados: set('g1'), desejados: set('g1'), considerados: ['g1'], existentes: [] })
    expect(manter).toEqual([])
    const tirar = calcularExcecoes({ herdados: set('g1'), desejados: set(), considerados: ['g1'], existentes: [] })
    expect(tirar).toEqual([{ grupo_id: 'g1', incluir: false, ordem: 0 }])
  })

  it('excecoes de grupos que a tela nao mostrou ficam como estavam', () => {
    const r = calcularExcecoes({
      herdados: set(),
      desejados: set('g2'),
      considerados: ['g2'],
      existentes: [{ grupo_id: 'oculto', incluir: true, ordem: 3 }],
    })
    expect(r).toEqual([
      { grupo_id: 'oculto', incluir: true, ordem: 3 },
      { grupo_id: 'g2', incluir: true, ordem: 4 },
    ])
  })

  it('desmarcar um grupo acrescentado antes tira a excecao', () => {
    const r = calcularExcecoes({
      herdados: set(),
      desejados: set(),
      considerados: ['g1'],
      existentes: [{ grupo_id: 'g1', incluir: true, ordem: 0 }],
    })
    expect(r).toEqual([])
  })
})

describe('dias da semana', () => {
  it('nenhum dia ou todos os dias = sem programacao', () => {
    expect(programacaoDeDias([])).toBeNull()
    expect(programacaoDeDias([0, 1, 2, 3, 4, 5, 6])).toBeNull()
  })

  it('sabado vira uma janela de dia inteiro', () => {
    expect(programacaoDeDias([6])).toEqual({ janelas: [{ dias: [6], inicio: '00:00', fim: '24:00' }] })
  })

  it('le de volta so os dias inteiros; horario especial fica intacto', () => {
    expect(diasDaProgramacao(programacaoDeDias([5, 6]))).toEqual([5, 6])
    expect(diasDaProgramacao({ janelas: [{ dias: [6], inicio: '11:00', fim: '15:00' }] })).toBeNull()
    expect(diasDaProgramacao(null)).toEqual([])
  })

  it('rotulo curto para o cartao do item', () => {
    expect(rotuloProgramacao(null)).toBeNull()
    expect(rotuloProgramacao(programacaoDeDias([6]))).toBe('Só sábado')
    expect(rotuloProgramacao(programacaoDeDias([1, 3, 5]))).toBe('Seg, Qua e Sex')
    expect(rotuloProgramacao({ janelas: [{ dias: [6], inicio: '11:00', fim: '15:00' }] })).toBe('Horário especial')
  })
})

describe('excecoesAtuais', () => {
  const g = (id: string, origem: 'categoria' | 'item', ordem = 0) =>
    ({ id, origem, ordem }) as never
  it('reconstroi acrescimos e remocoes a partir dos grupos efetivos', () => {
    const item = { grupos: [g('herdado', 'categoria'), g('extra', 'item', 5)] }
    expect(excecoesAtuais(item, ['herdado', 'removido'])).toEqual([
      { grupo_id: 'extra', incluir: true, ordem: 5 },
      { grupo_id: 'removido', incluir: false, ordem: 1 },
    ])
  })
})
