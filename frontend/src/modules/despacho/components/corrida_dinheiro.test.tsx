// diego-r10-001: o cartão da corrida mostra o dinheiro com o motoboy que a api calcula (o front só formata).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ToastProvider } from '@/shared/ui'
import type { Corrida } from '../api'
import { CorridaCard } from './CorridaCard'

type Parada = Corrida['paradas'][number]

function parada(n: number, forma: Parada['forma_pagamento'], total: number): Parada {
  return {
    pedido_id: `11111111-1111-4111-8111-11111111111${n}`,
    loja_id: '33333333-3333-4333-8333-333333333333',
    loja_nome: 'Fornada Doceria',
    codigo: `261220-00${n}`,
    status: 'saiu_entrega',
    ordem_parada: n,
    total_centavos: total,
    zona_id: null,
    zona_nome: null,
    valor_motoboy_centavos: 500,
    fora_da_area: false,
    taxa_entrega_centavos: 500,
    forma_pagamento: forma,
    troco_para_centavos: null,
    fiado: false,
    situacao_pagamento: 'a_receber',
    falta_receber_centavos: total,
    troco_centavos: null,
    dinheiro_com_motoboy_centavos: forma === 'dinheiro' ? total : 0,
    troco_insuficiente: false,
    origem: 'whatsapp',
    cliente_nome: 'Mariana',
    endereco: { resumo: 'Rua A, 10', bairro: 'Moema', lat: null, lng: null },
  }
}

const corrida = {
  id: '99999999-9999-4999-8999-999999999999',
  status: 'despachada',
  cancelada: false,
  sugerida: false,
  motoboy_id: '88888888-8888-4888-8888-888888888888',
  motoboy_nome: 'Diego',
  despachada_em: '2026-12-20T15:00:00.000Z',
  concluida_em: null,
  criado_em: '2026-12-20T14:00:00.000Z',
  valor_motoboy_total_centavos: 1500,
  dinheiro_com_motoboy_centavos: 7400,
  paradas: [parada(1, 'dinheiro', 3000), parada(2, 'dinheiro', 4400), parada(3, 'pix', 2400)],
} as unknown as Corrida

function montar(c: Corrida) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <CorridaCard corrida={c} motoboys={[]} />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

afterEach(cleanup)

describe('CorridaCard: dinheiro com o motoboy', () => {
  it('mostra o total em dinheiro que a api devolve', () => {
    montar(corrida)
    expect(screen.getByText(/Dinheiro com o motoboy/).textContent).toMatch(/R\$\s74,00/)
  })

  it('não mostra a linha quando nenhuma parada é em dinheiro', () => {
    montar({ ...corrida, dinheiro_com_motoboy_centavos: 0, paradas: [parada(1, 'pix', 3000)] } as Corrida)
    expect(screen.queryByText(/Dinheiro com o motoboy/)).toBeNull()
  })
})
