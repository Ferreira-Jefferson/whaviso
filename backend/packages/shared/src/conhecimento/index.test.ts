import { describe, expect, it } from 'vitest'
import { podeCachear, validarConteudoConservador, validarDocumento, validarPergunta } from './index'

describe('validarDocumento: frases reais da dona', () => {
  it.each([
    'Bolo só com 48 horas de antecedência, sinal de 50% no Pix.',
    'Encomenda para hoje só até as 10h, depois só para amanhã.',
    'O prazo de entrega é de 40 minutos no centro e 60 nos bairros.',
    'Cobramos sinal de 30% para confirmar a encomenda.',
    'No momento da retirada, confira o pedido.',
    'Aceitamos cartão, dinheiro e Pix na entrega.',
  ])('passa: %s', (texto) => {
    expect(validarDocumento(texto).ok).toBe(true)
  })

  it.each([
    ['A pizza grande custa R$ 59,90', 'preco'],
    ['O combo sai por 35,00 reais', 'preco'],
    ['Hoje temos feijoada', 'temporal'],
    ['No momento estamos sem bolo de cenoura', 'temporal'],
    ['O suco está esgotado', 'disponibilidade'],
    ['Chave Pix: 11988887777', 'pix'],
    ['Ligue para (11) 98888-7777', 'telefone'],
    ['CPF 123.456.789-09', 'documento'],
    ['token: abc123', 'segredo'],
  ])('barra: %s', (texto, motivo) => {
    const r = validarDocumento(texto)
    expect(r.ok).toBe(false)
    expect(r.motivos).toContain(motivo)
  })

  it('devolve o trecho só de dado vivo, nunca de telefone', () => {
    const r = validarDocumento('Custa R$ 40 e o contato é (11) 98888-7777')
    expect(r.trechos).toEqual([{ motivo: 'preco', trecho: 'R$ 4' }])
    expect(JSON.stringify(r)).not.toContain('98888')
  })
})

describe('validarPergunta', () => {
  it('aceita pergunta de preço, barra telefone', () => {
    expect(validarPergunta('Quanto custa R$ 40 de entrega?').ok).toBe(true)
    expect(validarPergunta('Meu número é 11 98888-7777').ok).toBe(false)
  })
})

describe('validador conservador (cache e sugestão da IA)', () => {
  it('barra a palavra solta que o documento aceita', () => {
    expect(validarConteudoConservador('Encomenda para hoje').ok).toBe(false)
    expect(validarConteudoConservador('Pague no pix').ok).toBe(false)
  })
  it('só cacheia pergunta e resposta estáveis', () => {
    expect(podeCachear('Vocês fazem entrega?', 'Sim, na região central.')).toBe(true)
    expect(podeCachear('Quanto custa?', 'Custa R$ 40')).toBe(false)
  })
})
