// Zona por raio: o centro aparece em texto (endereço da loja ou coordenadas), sem depender do mapa.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./SeletorAreaLeaflet', () => ({ default: () => null }))
vi.mock('./useGeocodificarEndereco', () => ({
  useGeocodificarEndereco: () => ({ geocodificar: vi.fn() }),
}))

import { SeletorArea } from './SeletorArea'

afterEach(cleanup)

describe('SeletorArea: centro do raio em texto', () => {
  it('sem centro próprio, diz que o centro é o endereço da loja e mostra as coordenadas', () => {
    render(<SeletorArea modo="raio" valor={null} onChange={() => undefined} centroLoja={{ lat: -23.55, lng: -46.63 }} />)
    const t = screen.getByTestId('centro-do-raio').textContent
    expect(t).toContain('endereço da loja')
    expect(t).toContain('-23,55000, -46,63000')
    expect(t).toContain('raio de 3 km')
  })

  it('com centro diferente da loja, mostra as coordenadas e o raio da zona', () => {
    render(
      <SeletorArea
        modo="raio"
        valor={{ tipo: 'raio', centro: { lat: -23.6, lng: -46.7 }, metros: 4500 }}
        onChange={() => undefined}
        centroLoja={{ lat: -23.55, lng: -46.63 }}
      />,
    )
    const t = screen.getByTestId('centro-do-raio').textContent
    expect(t).toContain('-23,60000, -46,70000 (latitude, longitude)')
    expect(t).toContain('raio de 4,5 km')
    expect(t).not.toContain('endereço da loja')
  })
})
