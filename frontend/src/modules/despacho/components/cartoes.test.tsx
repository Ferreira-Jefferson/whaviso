// Cartões do despacho: entrega por aplicativo sem motoboy (patricia-r3-003) e pedidos na rua (cida-r3-002).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PedidoPronto } from '../api'
import { PedidoNaRuaCard } from './PedidoNaRuaCard'
import { PedidoProntoCard } from './PedidoProntoCard'

const base: PedidoPronto = {
  pedido_id: '11111111-1111-4111-8111-111111111111',
  codigo: '261215-004',
  status: 'pronto',
  total_centavos: 7500,
  zona_id: null,
  zona_nome: null,
  valor_motoboy_centavos: 0,
  fora_da_area: false,
  taxa_entrega_centavos: 800,
  forma_pagamento: 'dinheiro',
  troco_para_centavos: 10000,
  fiado: false,
  origem: 'whatsapp',
  cliente_nome: 'Mariana',
  motoboy_id: null,
  motoboy_nome: null,
  por_aplicativo: false,
  endereco: { resumo: 'Rua A, 10', bairro: 'Centro', lat: null, lng: null },
  criado_em: '2026-12-15T15:00:00.000Z',
}

afterEach(cleanup)

describe('PedidoProntoCard', () => {
  it('sem motoboy, "Saiu para entrega" fica desligado e "Saiu por aplicativo" sai sem escolher motoboy', () => {
    const aoSair = vi.fn()
    const aoSairPorAplicativo = vi.fn()
    render(
      <PedidoProntoCard
        pedido={base}
        motoboys={[]}
        selecionado={false}
        aoAlternar={() => undefined}
        aoAtribuir={() => undefined}
        atribuindo={false}
        aoSair={aoSair}
        aoSairPorAplicativo={aoSairPorAplicativo}
        saindo={false}
      />,
    )
    expect((screen.getByRole('button', { name: 'Saiu para entrega' }) as HTMLButtonElement).disabled).toBe(true)
    const app = screen.getByRole('button', { name: 'Saiu por aplicativo' })
    expect((app as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(app)
    expect(aoSairPorAplicativo).toHaveBeenCalledTimes(1)
    expect(aoSair).not.toHaveBeenCalled()
  })
})

// patricia-r2-p3-05: retirada pronta não mostra dados de entrega (endereço, zona, repasse do motoboy).
describe('PedidoProntoCard: retirada', () => {
  it('mostra "Cliente retirou" e nenhum dado de entrega', () => {
    render(
      <PedidoProntoCard
        pedido={{ ...base, endereco: { resumo: null, bairro: null, lat: null, lng: null }, taxa_entrega_centavos: 0 }}
        motoboys={[]}
        retirada
        selecionado={false}
        aoAlternar={() => undefined}
        aoAtribuir={() => undefined}
        atribuindo={false}
        aoSair={() => undefined}
        saindo={false}
      />,
    )
    expect(screen.getByRole('button', { name: 'Cliente retirou' })).toBeTruthy()
    expect(screen.getByText('Retirada no balcão')).toBeTruthy()
    expect(screen.queryByText(/Endereço não informado/)).toBeNull()
    expect(screen.queryByText(/Zona:/)).toBeNull()
    expect(screen.queryByText(/Motoboy recebe/)).toBeNull()
  })
})

describe('PedidoNaRuaCard', () => {
  it('mostra com quem está, pagamento e troco a levar', () => {
    render(<PedidoNaRuaCard pedido={{ ...base, status: 'saiu_entrega', motoboy_id: 'x', motoboy_nome: 'Diego' }} aoEntregue={() => undefined} />)
    expect(screen.getByText('Pedido 261215-004')).toBeTruthy()
    expect(screen.getByText('Com Diego')).toBeTruthy()
    expect(screen.getByText(/Dinheiro, troco para/)).toBeTruthy()
    expect(screen.getByText(/levar .*25,00 de troco/)).toBeTruthy()
    expect(screen.getByText('Rua A, 10 · Centro')).toBeTruthy()
  })

  it('fiado diz que não é para cobrar na porta (cida-r5-001)', () => {
    render(<PedidoNaRuaCard pedido={{ ...base, status: 'saiu_entrega', forma_pagamento: null, troco_para_centavos: null, fiado: true }} aoEntregue={() => undefined} />)
    expect(screen.getByText('Fiado (paga depois): não cobrar na porta')).toBeTruthy()
    expect(screen.queryByText('Pagamento não informado')).toBeNull()
  })

  it('pedido fora da área mostra o aviso também na rua (patricia-r5)', () => {
    render(<PedidoNaRuaCard pedido={{ ...base, status: 'saiu_entrega', fora_da_area: true, taxa_entrega_centavos: 0 }} aoEntregue={() => undefined} />)
    expect(screen.getByText('Fora da área')).toBeTruthy()
  })

  it('entrega por aplicativo não cita motoboy', () => {
    render(<PedidoNaRuaCard pedido={{ ...base, status: 'saiu_entrega', por_aplicativo: true }} aoEntregue={() => undefined} />)
    expect(screen.getByText('Com Entregador de aplicativo')).toBeTruthy()
  })

  it('com mais de uma loja, o código vem com o nome da loja (o código repete entre lojas)', () => {
    render(<PedidoNaRuaCard pedido={{ ...base, status: 'saiu_entrega', por_aplicativo: true }} lojaNome="Doces da Patrícia" aoEntregue={() => undefined} />)
    expect(screen.getByText('Doces da Patrícia · Mariana')).toBeTruthy()
    expect(screen.getByText('WhatsApp')).toBeTruthy()
  })

  it('tem o botão Entregue, que chama a ação do pedido (patricia-r4-001)', () => {
    const aoEntregue = vi.fn()
    render(<PedidoNaRuaCard pedido={{ ...base, status: 'saiu_entrega', por_aplicativo: true }} aoEntregue={aoEntregue} />)
    fireEvent.click(screen.getByRole('button', { name: /Entregue/ }))
    expect(aoEntregue).toHaveBeenCalledTimes(1)
  })
})
