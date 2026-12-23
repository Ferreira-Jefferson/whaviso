// Patrícia (L10A): o card da encomenda entregue não diz que falta receber.
import { describe, expect, it } from 'vitest'
import { avisoConclusaoEncomenda, nomeDeQuemMarcou, textoSinalDoCard, centavosSemQuebra } from './estados'

const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`

describe('sinal no card da encomenda', () => {
  it('encomenda em andamento mostra o que falta receber', () => {
    expect(textoSinalDoCard(15000, 7500, 7500, 'em_preparo', brl)).toBe('Sinal R$ 75,00 · Falta receber R$ 75,00')
  })
  it('encomenda entregue ou retirada diz que foi paga por inteiro', () => {
    expect(textoSinalDoCard(15000, 7500, 0, 'entregue', brl)).toBe('Sinal R$ 75,00 · Pago por inteiro')
    expect(textoSinalDoCard(15000, 7500, 0, 'entregue', brl, 'dinheiro')).toBe('Sinal R$ 75,00 · Pago por inteiro')
  })
  it('entregue só com o sinal pago e sem forma do restante não diz "Pago por inteiro"', () => {
    const t = textoSinalDoCard(15000, 7500, 0, 'entregue', brl, null)
    expect(t).toBe('Sinal R$ 75,00 · Restante R$ 75,00 sem forma de pagamento registrada')
    expect(t).not.toContain('Pago por inteiro')
    // Sinal que cobre o total: nada fica sem forma.
    expect(textoSinalDoCard(7500, 7500, 0, 'entregue', brl, null)).toBe('Sinal R$ 75,00 · Pago por inteiro')
  })
})

describe('conclusão de encomenda (marcos-r12-001)', () => {
  const card = { agendado_para: '2026-12-23T13:00:00Z', falta_receber_centavos: 11000, forma_pagamento: 'pix' as const }
  it('pergunta pelo saldo e avisa data futura', () => {
    const a = avisoConclusaoEncomenda(card, '2026-12-20', '2026-12-23', brl)
    expect(a?.saldo).toBe(11000)
    expect(a?.futura).toBe(true)
    expect(a?.texto).toContain('R$ 110,00')
    expect(a?.texto).toContain('ainda não chegou')
  })
  it('sem saldo e data de hoje não pergunta; pedido comum não pergunta', () => {
    expect(avisoConclusaoEncomenda({ ...card, falta_receber_centavos: 0 }, '2026-12-23', '2026-12-23', brl)).toBeNull()
    expect(avisoConclusaoEncomenda({ ...card, agendado_para: null }, '2026-12-20', null, brl)).toBeNull()
  })
})

describe('nome de quem marcou (marcos-r12-004)', () => {
  it('mostra o nome e não o e-mail; sem nome legível, usa o e-mail', () => {
    expect(nomeDeQuemMarcou('marcos.silva@fornada.com')).toBe('Marcos Silva')
    expect(nomeDeQuemMarcou('marcos@fornada.com')).toBe('Marcos')
    expect(nomeDeQuemMarcou('loja123@fornada.com')).toBe('loja123@fornada.com')
  })
})

it('o valor do sinal não quebra entre o "R$" e o número', () => {
  const texto = textoSinalDoCard(15000, 7500, 7500, 'em_preparo', centavosSemQuebra)
  expect(texto).toContain('Falta receber R$\u00a075,00')
})
