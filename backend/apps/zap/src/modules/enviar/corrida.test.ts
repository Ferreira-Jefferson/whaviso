import { describe, expect, it } from 'vitest'
import { pagamentoDoPedido, variaveisDaCorrida, type PedidoDaCorrida } from './corrida'

const base: PedidoDaCorrida = {
  codigo: 'A1', ordem_parada: 1, logradouro: 'Rua das Flores', numero: '12', complemento: null, bairro: 'Centro',
  referencia: 'Portão azul', valor_motoboy_centavos: 800, forma_pagamento: 'dinheiro', total_centavos: 3500,
  troco_para_centavos: null, situacao_pagamento: 'a_receber', falta_receber_centavos: 3500, troco_centavos: null,
  dinheiro_com_motoboy_centavos: 3500,
}

describe('texto da corrida ao motoboy', () => {
  it('um pedido em dinheiro com troco diz quanto cobrar e devolver', () => {
    const v = variaveisDaCorrida([{ ...base, troco_para_centavos: 10000 }])
    expect(v).toEqual({
      pedido_codigo: 'A1',
      endereco: 'Rua das Flores 12, Centro',
      referencia: 'Portão azul',
      pagamento: 'Dinheiro, cobrar R$ 35,00, troco para R$ 100,00 (devolver R$ 65,00)',
      valor_motoboy: 'R$ 8,00',
    })
  })

  it('fiado nunca diz cobrar, qualquer que seja a forma', () => {
    const t = pagamentoDoPedido({ ...base, situacao_pagamento: 'fiado', troco_para_centavos: 5000 })
    expect(t).toMatch(/não cobrar/)
    expect(t).not.toMatch(/Dinheiro|troco/)
  })

  it('Pix pago e pedido quitado não mandam cobrar', () => {
    expect(pagamentoDoPedido({ ...base, forma_pagamento: 'pix', situacao_pagamento: 'pix_pago' })).toBe('Pix já pago, não cobrar')
    expect(pagamentoDoPedido({ ...base, situacao_pagamento: 'quitado' })).toBe('Já pago, não cobrar')
  })

  it('cartão diz quanto cobrar; sem forma, combine com a loja', () => {
    expect(pagamentoDoPedido({ ...base, forma_pagamento: 'credito' })).toBe('Cartão de crédito na entrega, cobrar R$ 35,00')
    expect(pagamentoDoPedido({ ...base, forma_pagamento: null })).toBe('Combine com a loja')
  })

  it('vários pedidos: lista por código e soma só o dinheiro que não é fiado', () => {
    const v = variaveisDaCorrida([
      { ...base, codigo: 'A1', forma_pagamento: 'pix', situacao_pagamento: 'pix_pago', dinheiro_com_motoboy_centavos: 0 },
      { ...base, codigo: 'A2', ordem_parada: 2 },
      { ...base, codigo: 'A3', ordem_parada: 3, situacao_pagamento: 'fiado' },
    ])
    expect(v.pedido_codigo).toBe('A1, A2, A3')
    expect(v.pagamento).toContain('A3: Fiado (paga depois), não cobrar na porta')
    expect(v.pagamento).toContain('Dinheiro a devolver à loja no fim: R$ 35,00')
    expect(v.valor_motoboy).toBe('R$ 24,00')
  })

  it('sem valor da zona: A combinar; sem endereço: Sem endereço', () => {
    const v = variaveisDaCorrida([{ ...base, valor_motoboy_centavos: null, logradouro: null, numero: null, bairro: null, referencia: null }])
    expect(v.valor_motoboy).toBe('A combinar')
    expect(v.endereco).toBe('Sem endereço')
    expect(v.referencia).toBe('Sem referência')
  })
})
