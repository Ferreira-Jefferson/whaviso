// Cartões do despacho: entrega por aplicativo sem motoboy (patricia-r3-003) e pedidos na rua (cida-r3-002).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { MotoboyCarga, PedidoPronto } from '../api'
import { AjustarEntregaDialog } from './AjustarEntregaDialog'
import { PedidoNaRuaCard } from './PedidoNaRuaCard'
import { PedidoProntoCard } from './PedidoProntoCard'

const base: PedidoPronto = {
  pedido_id: '11111111-1111-4111-8111-111111111111',
  loja_id: '22222222-2222-4222-8222-222222222222',
  loja_nome: 'Loja Centro',
  codigo: '261215-004',
  status: 'pronto',
  total_centavos: 7500,
  zona_id: null,
  zona_nome: null,
  valor_motoboy_centavos: 0,
  fora_da_area: false,
  sugestao_fora_da_area: null,
  taxa_entrega_centavos: 800,
  forma_pagamento: 'dinheiro',
  troco_para_centavos: 10000,
  fiado: false,
  pago_online: false,
  situacao_pagamento: 'a_receber', falta_receber_centavos: 7500, troco_centavos: 2500, dinheiro_com_motoboy_centavos: 7500, troco_insuficiente: false,
  origem: 'whatsapp',
  cliente_nome: 'Mariana',
  motoboy_id: null,
  motoboy_nome: null,
  por_aplicativo: false, agendado_para: null, sinal_centavos: 0,
  endereco: { resumo: 'Rua A, 10', bairro: 'Centro', lat: null, lng: null },
  criado_em: '2026-12-15T15:00:00.000Z',
}

afterEach(cleanup)

beforeAll(() => {
  // jsdom não implementa <dialog>.showModal.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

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
    render(<PedidoNaRuaCard pedido={{ ...base, status: 'saiu_entrega', forma_pagamento: null, troco_para_centavos: null, fiado: true, situacao_pagamento: 'fiado' }} aoEntregue={() => undefined} />)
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

// cida-r6-p3-fora-area-taxa0: fora da área chega com taxa e repasse zerados; o dono define os dois.
describe('entrega fora da área', () => {
  const fora: PedidoPronto = { ...base, fora_da_area: true, taxa_entrega_centavos: 0, valor_motoboy_centavos: 0, total_centavos: 6700 }

  it('o cartão avisa e oferece "Definir taxa e valor do motoboy"', () => {
    const aoAjustarEntrega = vi.fn()
    render(
      <PedidoProntoCard
        pedido={fora} motoboys={[]} selecionado={false} aoAlternar={() => undefined} aoAtribuir={() => undefined}
        atribuindo={false} aoSair={() => undefined} saindo={false} aoAjustarEntrega={aoAjustarEntrega}
      />,
    )
    expect(screen.getByText(/Fora da área de entrega e sem taxa/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Definir taxa e valor do motoboy' }))
    expect(aoAjustarEntrega).toHaveBeenCalledTimes(1)
  })

  it('o diálogo envia taxa e valor do motoboy em centavos', () => {
    const aoSalvar = vi.fn()
    render(<AjustarEntregaDialog pedido={fora} salvando={false} aoSalvar={aoSalvar} aoFechar={() => undefined} />)
    fireEvent.change(screen.getByLabelText('Taxa de entrega'), { target: { value: '8' } })
    fireEvent.change(screen.getByLabelText('Valor do motoboy'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(aoSalvar).toHaveBeenCalledWith(800, 500)
  })
})

// A situação do pagamento vem pronta da api (função dinheiro_do_pedido); o cartão só traduz no selo.
describe('PedidoProntoCard: selo do Pix (cida r14, P3)', () => {
  const ver = (extra: Partial<PedidoPronto>) =>
    render(
      <PedidoProntoCard
        pedido={{ ...base, forma_pagamento: 'pix', troco_para_centavos: null, ...extra }} motoboys={[]} selecionado={false}
        aoAlternar={() => undefined} aoAtribuir={() => undefined} atribuindo={false} aoSair={() => undefined} saindo={false}
      />,
    )
  it('Pix confirmado mostra "Pix pago"', () => {
    ver({ situacao_pagamento: 'pix_pago' })
    expect(screen.getByText('Pix pago')).toBeTruthy()
  })
  it('Pix sem pagamento confirmado mostra "Pix a confirmar"', () => {
    ver({ situacao_pagamento: 'pix_a_confirmar' })
    expect(screen.getByText('Pix a confirmar')).toBeTruthy()
  })
  it('Pix com sinal recebido fala do saldo (patricia-r15-003)', () => {
    ver({ situacao_pagamento: 'pix_saldo_a_confirmar' })
    expect(screen.queryByText('Pix a confirmar')).toBeNull()
    expect(screen.getByText('Pix do saldo a confirmar')).toBeTruthy()
  })
  it('Pix confirmado com saldo a receber diz "Pix parcial" (patricia-r16-001)', () => {
    ver({ situacao_pagamento: 'pix_parcial' })
    expect(screen.getByText('Pix parcial')).toBeTruthy()
    expect(screen.queryByText('Pix pago')).toBeNull()
  })
})

// Tema 25: escolher o motoboy já atribui; com um só motoboy livre, "Saiu com <nome>" é um toque.
describe('PedidoProntoCard: atribuir e sair num toque', () => {
  const moto = (id: string, nome: string, ocupado = 0) => ({
    id, nome, veiculo: 'moto', corridas_abertas: ocupado, pedidos_em_aberto: 0,
    corridas_abertas_outras_lojas: 0, pedidos_em_aberto_outras_lojas: 0, ocupado_em_lojas: [],
    lojas_atendidas: [], lojas_atendidas_ids: [],
  }) as unknown as MotoboyCarga
  function montar(motoboys: MotoboyCarga[], extra: Partial<PedidoPronto> = {}) {
    const aoSair = vi.fn()
    const aoAtribuir = vi.fn()
    render(
      <PedidoProntoCard
        pedido={{ ...base, ...extra }} motoboys={motoboys} selecionado={false} aoAlternar={() => undefined}
        aoAtribuir={aoAtribuir} atribuindo={false} aoSair={aoSair} saindo={false}
      />,
    )
    return { aoSair, aoAtribuir }
  }

  it('um só motoboy livre: o botão diz o nome e leva o id dele', () => {
    const { aoSair } = montar([moto('m1', 'Diego')])
    fireEvent.click(screen.getByRole('button', { name: 'Saiu com Diego' }))
    expect(aoSair).toHaveBeenCalledWith('m1')
  })

  it('escolher no seletor já atribui, sem botão Atribuir', () => {
    const { aoAtribuir } = montar([moto('m1', 'Diego'), moto('m2', 'Rafael')])
    expect(screen.queryByRole('button', { name: 'Atribuir' })).toBeNull()
    fireEvent.change(screen.getByLabelText(/Motoboy para o pedido/), { target: { value: 'm2' } })
    expect(aoAtribuir).toHaveBeenCalledWith('m2')
    // Com dois motoboys, ninguém vem escolhido: o botão segue desligado.
    expect((screen.getByRole('button', { name: 'Saiu para entrega' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('o único motoboy está ocupado: não vem escolhido', () => {
    montar([moto('m1', 'Diego', 1)])
    expect((screen.getByRole('button', { name: 'Saiu para entrega' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('pedido com motoboy já atribuído sai sem id extra', () => {
    const { aoSair } = montar([moto('m1', 'Diego')], { motoboy_id: 'm1', motoboy_nome: 'Diego' })
    fireEvent.click(screen.getByRole('button', { name: 'Saiu para entrega' }))
    expect(aoSair).toHaveBeenCalledWith(undefined)
  })
})
