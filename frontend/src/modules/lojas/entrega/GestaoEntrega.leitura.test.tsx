// joana-r8v-24: o atendente vê as zonas e as taxas, mas não gerencia. Sem a permissão de ver, a tela diz "Sem permissão".
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Peça de várias lojas, com teste próprio em shared/trazer_de_loja.
vi.mock('@/shared/trazer_de_loja', () => ({ TrazerDeLoja: () => null, AvisoSoDestaLoja: () => null }))
import type { Zona } from './api'

const zona = {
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
} as unknown as Zona

let acesso = { ver: true, gerir: false }
vi.mock('./api', () => ({
  useZonas: () => ({ data: { itens: [zona] }, isPending: false, isError: false, isSuccess: true, refetch: vi.fn() }),
}))
vi.mock('./ZonaDialog', () => ({ ZonaDialog: () => null }))
vi.mock('./LoteDialog', () => ({ LoteDialog: () => null }))
vi.mock('./CobrancaZona', () => ({ CobrancaZona: () => <p>seletor de cobrança</p> }))
vi.mock('./permissoes', () => ({ useAcessoZonas: () => acesso }))

import { GestaoEntrega } from './GestaoEntrega'

afterEach(cleanup)

describe('GestaoEntrega por permissão', () => {
  it('quem só vê: lista a zona e a taxa, sem botões de gerir', () => {
    acesso = { ver: true, gerir: false }
    render(<GestaoEntrega />)
    expect(screen.getAllByText('Moema').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/R\$\s7,00/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Nova zona/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Importar bairros/ })).toBeNull()
    expect(screen.queryByText('seletor de cobrança')).toBeNull()
  })

  it('quem gerencia: vê os botões', () => {
    acesso = { ver: true, gerir: true }
    render(<GestaoEntrega />)
    expect(screen.getByRole('button', { name: /Nova zona/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Importar bairros/ })).toBeTruthy()
  })

  it('sem permissão de ver: mostra "Sem permissão"', () => {
    acesso = { ver: false, gerir: false }
    render(<GestaoEntrega />)
    expect(screen.getByText('Sem permissão')).toBeTruthy()
    expect(screen.queryByText('Moema')).toBeNull()
  })
})
