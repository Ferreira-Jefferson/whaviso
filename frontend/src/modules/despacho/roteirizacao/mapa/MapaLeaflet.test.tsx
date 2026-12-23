import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import MapaLeaflet from './MapaLeaflet'
import type { TrajetoCorrida } from './geo'

const trajeto = {
  ordemSaida: 2,
  cor: 'black',
  linha: [],
  semPonto: [],
  paradas: [{ ordem: 1, ponto: { lat: -23.5, lng: -46.6 }, parada: { codigo: 'A12' } }],
} as unknown as TrajetoCorrida

describe('MapaLeaflet do despacho', () => {
  it('a área de acerto do toque fica abaixo do desenho da parada e escolhe a mesma corrida', () => {
    const onAtiva = vi.fn()
    const { container } = render(<MapaLeaflet origem={null} trajetos={[trajeto]} ativa={null} onAtiva={onAtiva} />)
    const acerto = container.querySelector<HTMLElement>('.whv-mapa-acerto')!
    const parada = container.querySelector<HTMLElement>('.whv-mapa-parada')!

    expect(Number(acerto.style.zIndex)).toBeLessThan(Number(parada.style.zIndex))
    fireEvent.click(acerto)
    expect(onAtiva).toHaveBeenCalledWith(2)
  })
})
