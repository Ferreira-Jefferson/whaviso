import { describe, expect, it } from 'vitest'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import {
  chegouPedidoNovo,
  destinosMover,
  primeiraColunaComPedido,
  rotuloEntregador,
  saldoDoPedido,
  semanaDe,
  somarDias,
  textoPagamento,
  textoRetirada,
  trocoADevolver,
} from './estados'

describe('aba inicial, aviso de pedido novo e card de retirada', () => {
  it('abre na primeira etapa com pedido, e em Novo quando não há nenhum', () => {
    expect(primeiraColunaComPedido({ novo: 0, em_preparo: 0, pronto: 2, entregue: 5 })).toBe('pronto')
    expect(primeiraColunaComPedido({ novo: 1, entregue: 5 })).toBe('novo')
    expect(primeiraColunaComPedido({})).toBe('novo')
    expect(primeiraColunaComPedido({ problema: 3 })).toBe('novo')
  })

  it('avisa pedido novo pelo id, mesmo quando outro sai de Novo na mesma hora', () => {
    expect(chegouPedidoNovo(new Set(['a', 'b']), ['b', 'c'])).toBe(true)
    expect(chegouPedidoNovo(new Set(['a', 'b']), ['b'])).toBe(false)
    expect(chegouPedidoNovo(new Set(), [])).toBe(false)
  })

  it('o card mostra Entrega por aplicativo quando a entrega não tem motoboy', () => {
    expect(rotuloEntregador({ motoboy_nome: null, entrega_por_aplicativo: true })).toBe('Entrega por aplicativo')
    expect(rotuloEntregador({ motoboy_nome: 'Diego', entrega_por_aplicativo: false })).toBe('Diego')
    expect(rotuloEntregador({ motoboy_nome: null, entrega_por_aplicativo: false })).toBe('Entrega')
  })

  it('retirada concluída diz quem retirou e a hora; entrega não mostra a linha', () => {
    const hora = () => '19:42'
    const base = { status: 'entregue', modalidade: 'retirada', cliente_nome: 'Lia', entregue_em: '2026-12-15T22:42:00.000Z' }
    expect(textoRetirada(base as never, hora)).toBe('Lia retirou às 19:42')
    expect(textoRetirada({ ...base, entregue_em: null } as never, hora)).toBe('Lia retirou')
    expect(textoRetirada({ ...base, modalidade: 'entrega' } as never, hora)).toBeNull()
    expect(textoRetirada({ ...base, status: 'pronto' } as never, hora)).toBeNull()
  })
})

const fmt = (c: number) => `R$ ${(c / 100).toFixed(2)}`

describe('pagamento e troco do pedido', () => {
  it('mostra a forma e o troco pedido em dinheiro', () => {
    const p = { forma_pagamento: 'dinheiro' as const, troco_para_centavos: 5000, total_centavos: 3200 }
    expect(textoPagamento(p, fmt)).toBe('Dinheiro, troco para R$ 50.00')
    expect(trocoADevolver(p)).toBe(1800)
  })
  it('sem troco quando não é dinheiro ou o valor não cobre o total', () => {
    expect(trocoADevolver({ forma_pagamento: 'pix', troco_para_centavos: null, total_centavos: 3200 })).toBeNull()
    expect(trocoADevolver({ forma_pagamento: 'dinheiro', troco_para_centavos: 3200, total_centavos: 3200 })).toBeNull()
    expect(textoPagamento({ forma_pagamento: null, troco_para_centavos: null, total_centavos: 1 }, fmt)).toBe(
      'Pagamento não informado',
    )
  })
})

describe('fiado e retirada', () => {
  it('pedido fiado mostra "Fiado" no lugar da forma', () => {
    expect(textoPagamento({ forma_pagamento: null, troco_para_centavos: null, fiado: true, total_centavos: 1 }, fmt)).toBe(
      'Fiado (paga depois)',
    )
  })
  it('na retirada o último passo se chama "Cliente retirou"; na entrega segue "Entregue"', () => {
    const base = { status: 'saiu_entrega', destinos: ['entregue'] }
    const retirada = destinosMover({ ...base, modalidade: 'retirada' } as unknown as PedidoCard)
    const entrega = destinosMover({ ...base, modalidade: 'entrega' } as unknown as PedidoCard)
    expect(retirada[0]?.titulo).toBe('Cliente retirou')
    expect(entrega[0]?.titulo).toBe('Entregue')
  })
})

describe('encomenda: saldo e semana', () => {
  it('saldo nunca fica negativo', () => {
    expect(saldoDoPedido(10000, 4000)).toBe(6000)
    expect(saldoDoPedido(10000, 12000)).toBe(0)
  })
  it('a semana vai de segunda a domingo', () => {
    // 14/12/2026 é segunda-feira
    expect(semanaDe('2026-12-16')).toEqual({ de: '2026-12-14', ate: '2026-12-20' })
    expect(semanaDe('2026-12-20')).toEqual({ de: '2026-12-14', ate: '2026-12-20' })
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
  })
})
