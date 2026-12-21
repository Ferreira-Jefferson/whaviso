// Loja sem motoboy próprio (patricia): o cartão do despacho não mostra "Motoboy recebe R$ 0,00".
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { PedidoPronto } from '../api'
import { PedidoProntoCard } from './PedidoProntoCard'

const pedido: PedidoPronto = {
  pedido_id: '11111111-1111-4111-8111-111111111111',
  loja_id: '33333333-3333-4333-8333-333333333333',
  loja_nome: 'Fornada Doceria',
  codigo: '261215-010',
  status: 'pronto',
  total_centavos: 12000,
  zona_id: '22222222-2222-4222-8222-222222222222',
  zona_nome: 'Moema',
  valor_motoboy_centavos: 0,
  fora_da_area: false,
  sugestao_fora_da_area: null,
  taxa_entrega_centavos: 700,
  forma_pagamento: 'pix',
  troco_para_centavos: null,
  fiado: false,
  pago_online: false,
  situacao_pagamento: 'pix_a_confirmar', falta_receber_centavos: 12000, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false,
  origem: 'whatsapp',
  cliente_nome: 'Mariana',
  motoboy_id: null,
  motoboy_nome: null,
  por_aplicativo: false, agendado_para: null, sinal_centavos: 0,
  endereco: { resumo: 'Rua A, 10', bairro: 'Moema', lat: null, lng: null },
  criado_em: '2026-12-15T15:00:00.000Z',
}

const props = {
  motoboys: [],
  selecionado: false,
  aoAlternar: () => undefined,
  aoAtribuir: () => undefined,
  atribuindo: false,
  aoSair: () => undefined,
  aoSairPorAplicativo: () => undefined,
  saindo: false,
}

afterEach(cleanup)

describe('pedido pronto numa loja sem motoboy próprio', () => {
  it('não mostra "Motoboy recebe" quando a zona não paga repasse, mas mostra zona e taxa', () => {
    render(<PedidoProntoCard pedido={pedido} {...props} />)
    expect(screen.queryByText(/Motoboy recebe/)).toBeNull()
    expect(screen.getByText('Zona: Moema')).toBeTruthy()
    expect(screen.getByText(/Taxa de entrega: R\$\s7,00/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Saiu por aplicativo' })).toBeTruthy()
  })

  it('com repasse na zona, continua mostrando o valor do motoboy', () => {
    render(<PedidoProntoCard pedido={{ ...pedido, valor_motoboy_centavos: 600 }} {...props} />)
    expect(screen.getByText(/Motoboy recebe: R\$\s6,00/)).toBeTruthy()
  })
})
