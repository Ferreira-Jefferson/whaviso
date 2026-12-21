import { describe, expect, it } from 'vitest'
import { casarOpcao, normalizarTexto, pedeHumano, semBairroNoLogradouro } from './index'

const PAG = [
  { id: 'pix', textos: ['Pix', 'chave pix'] },
  { id: 'dinheiro', textos: ['Dinheiro', 'espécie', 'na mão'] },
  { id: 'cartao', textos: ['Cartão na entrega', 'cartão', 'crédito', 'débito', 'maquininha'] },
]

describe('normalizarTexto', () => {
  it('tira acento, caixa, pontuação e letra repetida', () => {
    expect(normalizarTexto('  NÃO!!  ')).toBe('nao')
    expect(normalizarTexto('Simmm')).toBe('sim')
    expect(normalizarTexto('Pode   confirmar.')).toBe('pode confirmar')
  })
  it('mantém dígitos repetidos', () => {
    expect(normalizarTexto('R$ 100')).toBe('r 100')
  })
})

describe('casarOpcao', () => {
  it.each([
    ['pix', 'pix'],
    ['PIXX', 'pix'],
    ['dinheiro', 'dinheiro'],
    ['vou pagar em dinheiro', 'dinheiro'],
    ['cartão', 'cartao'],
    ['no cartao de credito', 'cartao'],
    ['na mão', 'dinheiro'],
  ])('"%s" casa %s', (t, id) => {
    expect(casarOpcao(t, PAG)).toBe(id)
  })
  it.each([null, '', 'quero saber o prazo', 'não quero pix', 'pix ou dinheiro', 'asdf'])('%j não casa', (t) => {
    expect(casarOpcao(t, PAG)).toBeNull()
  })
  it('casa bairro com acento e frase em volta', () => {
    const bairros = [{ id: 'Limão', textos: ['Limão'] }, { id: 'Pirituba', textos: ['Pirituba'] }]
    expect(casarOpcao('limao', bairros)).toBe('Limão')
    expect(casarOpcao('moro no Limão', bairros)).toBe('Limão')
  })
  it('plural casa o singular e a frase mais longa vence', () => {
    const itens = [{ id: 'a', textos: ['Pizza'] }, { id: 'b', textos: ['Pizza doce'] }, { id: 'c', textos: ['Marmita'] }]
    expect(casarOpcao('quero a marmita', itens)).toBe('c')
    expect(casarOpcao('quero 2 marmitas', itens)).toBeNull()
    expect(casarOpcao('duas marmitas', itens)).toBeNull()
    expect(casarOpcao('pizza doce', itens)).toBe('b')
    expect(casarOpcao('pizza', itens)).toBe('a')
  })
  it('duas opções diferentes no texto: ambíguo', () => {
    const itens = [{ id: 'a', textos: ['Coca'] }, { id: 'b', textos: ['Guaraná'] }]
    expect(casarOpcao('coca e guarana', itens)).toBeNull()
  })
  it('modo exato exige o texto inteiro', () => {
    const sn = [{ id: 'sim', textos: ['sim', 'pode'] }, { id: 'nao', textos: ['nao'] }]
    expect(casarOpcao('Simm!', sn, { modo: 'exato' })).toBe('sim')
    expect(casarOpcao('sim, mas sem cebola', sn, { modo: 'exato' })).toBeNull()
  })
})

describe('pedeHumano', () => {
  it.each(['quero falar com um atendente', 'HUMANO', 'preciso falar com uma pessoa', 'chama o dono', 'quero uma pessoa', 'quero alguém de verdade'])(
    '"%s" pede humano',
    (t) => {
      expect(pedeHumano(t)).toBe(true)
    },
  )
  it.each([null, '', 'quero 2 marmitas pra gente', 'uma pizza pra gente', 'quero o cardápio', 'pode ser pix'])('%j não pede humano', (t) => {
    expect(pedeHumano(t)).toBe(false)
  })
})

describe('semBairroNoLogradouro', () => {
  it.each([
    ['Rua Doutor Zuquim 100, Limão', 'Limão', 'Rua Doutor Zuquim 100'],
    ['Rua Doutor Zuquim, Limão 100', 'Limao', 'Rua Doutor Zuquim 100'],
    ['rua doutor zuquim 100 - LIMÃO', 'Limão', 'rua doutor zuquim 100'],
    ['Rua Doutor Zuquim 100 Limão', 'Limão', 'Rua Doutor Zuquim 100'],
    ['Rua Doutor Zuquim 100', 'Limão', 'Rua Doutor Zuquim 100'],
    ['Rua do Limão 50', 'Limão', 'Rua do Limão 50'],
    ['Rua do Limão 50, Limão', 'Limão', 'Rua do Limão 50'],
    ['Rua A, Limãozinho', 'Limão', 'Rua A, Limãozinho'],
  ])('"%s" sem %s vira "%s"', (rua, bairro, esperado) => {
    expect(semBairroNoLogradouro(rua, bairro)).toBe(esperado)
  })
  it('sem bairro ou com rua que ficaria vazia devolve o original', () => {
    expect(semBairroNoLogradouro('Rua A, 10', null)).toBe('Rua A, 10')
    expect(semBairroNoLogradouro('Limão', 'Limão')).toBe('Limão')
  })
})
