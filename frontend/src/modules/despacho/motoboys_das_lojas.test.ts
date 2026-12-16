// kenji-dec-despacho: na esteira única, cada pedido oferece só os motoboys que atendem a loja DELE.
import { describe, expect, it } from 'vitest'
import { motoboysDasLojas, type MotoboyCarga } from './api'

const SUSHI = '11111111-1111-4111-8111-111111111111'
const VO = '22222222-2222-4222-8222-222222222222'

function m(nome: string, lojas: string[]): MotoboyCarga {
  return {
    id: `id-${nome}`, nome, veiculo: 'moto', corridas_abertas: 0, pedidos_em_aberto: 0,
    corridas_abertas_outras_lojas: 0, pedidos_em_aberto_outras_lojas: 0, ocupado_em_lojas: [],
    lojas_atendidas: [], lojas_atendidas_ids: lojas,
  }
}

const todos = [m('Bruno', [SUSHI, VO]), m('Rafa', [SUSHI]), m('Thiago', [VO])]

describe('motoboysDasLojas', () => {
  it('pedido do sushi: Bruno e Rafa, sem o Thiago', () => {
    expect(motoboysDasLojas(todos, [SUSHI]).map((x) => x.nome)).toEqual(['Bruno', 'Rafa'])
  })

  it('pedido da Vó: Bruno e Thiago, sem o Rafa', () => {
    expect(motoboysDasLojas(todos, [VO]).map((x) => x.nome)).toEqual(['Bruno', 'Thiago'])
  })

  it('corrida com paradas das duas lojas: só quem atende as duas', () => {
    expect(motoboysDasLojas(todos, [SUSHI, VO]).map((x) => x.nome)).toEqual(['Bruno'])
  })

  it('sem lojas, não filtra', () => {
    expect(motoboysDasLojas(todos, [])).toHaveLength(3)
  })
})
