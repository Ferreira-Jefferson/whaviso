import { describe, expect, it } from 'vitest'
import { botaoIgual, escolherBotao, escolherDaLista, respostaSimNao } from './entrada'
import { opcoesBairros, opcoesPagamento } from './opcoes'

describe('respostaSimNao (camada determinística)', () => {
  it.each(['SIM', 'Sim!', 'sim.', '  ok  ', 'Ok', 'POde', 'Pode  confirmar!', '👍 sim', 'simm', 'Simmm!', 'pode mandar'])('"%s" confirma', (t) => {
    expect(respostaSimNao(t)).toBe('sim')
  })
  it.each(['nao', 'NÃO.', 'Não!', 'n', 'Cancelar', 'cancela!!'])('"%s" cancela', (t) => {
    expect(respostaSimNao(t)).toBe('nao')
  })
  it.each([null, '', '   ', 'sim, mas sem cebola', 'cofirmo', 'quanto tempo demora?'])('%j não é reconhecido', (t) => {
    expect(respostaSimNao(t)).toBeNull()
  })
})

const texto = (t: string) => ({ tipo: 'texto' as const, texto: t, botaoId: null })
const botao = (id: string) => ({ tipo: 'botao' as const, texto: null, botaoId: id })

describe('escolherDaLista (casador único)', () => {
  const bairros = ['Limão', 'Pirituba']
  const ap = bairros
  it('aceita clique, número e texto que casa o rótulo', () => {
    expect(escolherDaLista(botao('Pirituba'), ap, opcoesBairros(bairros))).toBe('Pirituba')
    expect(escolherDaLista(texto('2'), ap, opcoesBairros(bairros))).toBe('Pirituba')
    expect(escolherDaLista(texto('limao'), ap, opcoesBairros(bairros))).toBe('Limão')
    expect(escolherDaLista(texto('moro no LIMÃO'), ap, opcoesBairros(bairros))).toBe('Limão')
  })
  it('não casa o que não foi apresentado nem número fora da lista', () => {
    expect(escolherDaLista(texto('Moema'), ap, opcoesBairros(bairros))).toBeNull()
    expect(escolherDaLista(texto('9'), ap, opcoesBairros(bairros))).toBeNull()
    expect(escolherDaLista(texto('limao'), ['Pirituba'], opcoesBairros(bairros))).toBeNull()
  })
})

describe('escolherBotao', () => {
  it('casa pagamento por texto e respeita Pix indisponível', () => {
    expect(escolherBotao(texto('vou de cartão'), opcoesPagamento(true))).toBe('pag:cartao')
    expect(escolherBotao(texto('pix'), opcoesPagamento(true))).toBe('pag:pix')
    expect(escolherBotao(texto('pix'), opcoesPagamento(false))).toBeNull()
    expect(escolherBotao(botao('pag:pix'), opcoesPagamento(false))).toBeNull()
    expect(botaoIgual(botao('x'), 'x')).toBe(true)
  })
})
