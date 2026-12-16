// A loja escolhe cobrar a entrega pelo bairro ou pela distância. O seletor só aparece quando a loja
// tem zona por bairro e zona por raio ou polígono; a escolha vai para a api.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/shared/ui'
import type { Zona } from './api'

const definir = vi.fn()
let modoAtual: 'bairro' | 'distancia' = 'bairro'
vi.mock('./api', () => ({
  useCobrancaZonas: () => ({ data: { modo: modoAtual } }),
  useDefinirCobrancaZonas: () => ({ mutate: definir, isPending: false }),
}))

import { CobrancaZona } from './CobrancaZona'
import { temBairroEArea } from './estados'

const zona = (o: Partial<Zona>): Zona =>
  ({
    id: '33333333-3333-4333-8333-333333333333', nome: 'Moema', tipo: 'bairro', bairro: 'Moema', area: null,
    taxa_cliente_centavos: 700, valor_motoboy_centavos: 0, pedido_minimo_centavos: null,
    frete_gratis_acima_centavos: null, ativo: true, pedidos_em_aberto: 0, ...o,
  }) as Zona
const raio = zona({ id: '44444444-4444-4444-8444-444444444444', nome: 'Raio 4 km', tipo: 'raio', bairro: null })

const montar = (zonas: Zona[]) =>
  render(
    <ToastProvider>
      <CobrancaZona zonas={zonas} />
    </ToastProvider>,
  )

describe('CobrancaZona', () => {
  beforeEach(() => {
    definir.mockReset()
    modoAtual = 'bairro'
  })
  afterEach(cleanup)

  it('loja só com bairro não vê a escolha (nada muda)', () => {
    montar([zona({})])
    expect(screen.queryByText('Como cobrar a entrega')).toBeNull()
  })

  it('zona de raio desativada não conta: só bairro ativo, sem escolha', () => {
    expect(temBairroEArea([zona({}), { ...raio, ativo: false }])).toBe(false)
  })

  it('escolha bairro: padrão marcado, explica que o bairro vale primeiro', () => {
    montar([zona({}), raio])
    expect(screen.getByRole('radio', { name: 'Cobrar pelo bairro' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText(/paga a taxa da zona do bairro dele/)).toBeTruthy()
  })

  it('escolha distância: clicar envia o modo distância à api', () => {
    montar([zona({}), raio])
    fireEvent.click(screen.getByRole('radio', { name: 'Cobrar pela distância' }))
    expect(definir).toHaveBeenCalledTimes(1)
    expect(definir.mock.calls[0]![0]).toBe('distancia')
  })

  it('já em distância: mostra a explicação da distância e clicar em bairro volta o padrão', () => {
    modoAtual = 'distancia'
    montar([zona({}), raio])
    expect(screen.getByRole('radio', { name: 'Cobrar pela distância' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText(/zona por raio ou polígono que cobre o endereço\. Se nenhuma/)).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Cobrar pelo bairro' }))
    expect(definir.mock.calls[0]![0]).toBe('bairro')
  })
})
