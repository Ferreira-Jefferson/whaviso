import { describe, expect, it } from 'vitest'
import { rotuloLeitura } from './rotulos'

describe('rotuloLeitura', () => {
  it('traduz a rota lida em texto simples', () => {
    expect(rotuloLeitura('GET /v1/conversas')).toBe('Leu as conversas')
    expect(rotuloLeitura('GET /v1/conversas/:id')).toBe('Leu uma conversa')
    expect(rotuloLeitura('GET /v1/pedidos')).toBe('Leu os pedidos')
    expect(rotuloLeitura('GET /v1/algo-novo')).toBe('Leu dados da loja')
  })
})
