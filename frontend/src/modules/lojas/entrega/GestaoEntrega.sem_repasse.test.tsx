// Zona sem repasse de motoboy (loja que entrega por aplicativo): a tabela diz "Sem repasse", não "R$ 0,00".
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Peça de várias lojas, com teste próprio em shared/trazer_de_loja.
vi.mock('@/shared/trazer_de_loja', () => ({ TrazerDeLoja: () => null, AvisoSoDestaLoja: () => null }))
import type { Zona } from './api'

const zona = (o: Partial<Zona>): Zona =>
  ({
    id: '33333333-3333-4333-8333-333333333333',
    nome: 'Moema',
    tipo: 'bairro',
    bairro: 'Moema',
    area: null,
    taxa_cliente_centavos: 700,
    valor_motoboy_centavos: 0,
    pedido_minimo_centavos: null,
    frete_gratis_acima_centavos: null,
    ativo: true,
    pedidos_em_aberto: 0,
    ...o,
  }) as Zona

let itens: Zona[] = []
vi.mock('./api', () => ({
  useZonas: () => ({ data: { itens }, isPending: false, isError: false, isSuccess: true, refetch: vi.fn() }),
}))
vi.mock('./ZonaDialog', () => ({ ZonaDialog: () => null }))
vi.mock('./LoteDialog', () => ({ LoteDialog: () => null }))
vi.mock('./CobrancaZona', () => ({ CobrancaZona: () => null }))
vi.mock('./permissoes', () => ({ useAcessoZonas: () => ({ ver: true, gerir: true }) }))

import { GestaoEntrega } from './GestaoEntrega'

afterEach(cleanup)

describe('GestaoEntrega sem motoboy próprio', () => {
  it('zonas sem repasse mostram "Sem repasse" e nenhum "R$ 0,00" de motoboy', () => {
    itens = [
      zona({}),
      zona({ id: '44444444-4444-4444-8444-444444444444', nome: 'Campo Belo', bairro: 'Campo Belo', taxa_cliente_centavos: 1000 }),
    ]
    render(<GestaoEntrega />)
    expect(screen.getAllByText('Sem repasse').length).toBeGreaterThanOrEqual(3)
    expect(screen.queryAllByText(/R\$\s0,00/)).toHaveLength(0)
  })

  it('zona com repasse mostra o valor', () => {
    itens = [zona({ valor_motoboy_centavos: 600 })]
    render(<GestaoEntrega />)
    expect(screen.getAllByText(/R\$\s6,00/).length).toBeGreaterThan(0)
    expect(screen.queryByText('Sem repasse')).toBeNull()
  })
})
