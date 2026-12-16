import { describe, expect, it } from 'vitest'
import { escolherZona, type ZonaCasavel } from './casamento'

const centro = { lat: -23.55, lng: -46.63 }
const bairro: ZonaCasavel & { id: string } = { id: 'b', tipo: 'bairro', bairro: 'Moema', area: null, taxa_cliente_centavos: 700 }
const raio: ZonaCasavel & { id: string } = { id: 'r', tipo: 'raio', bairro: null, area: { centro, metros: 4000 }, taxa_cliente_centavos: 1100 }
const dentro = { bairro: 'moema', lat: centro.lat + 0.009, lng: centro.lng }
const longe = { bairro: 'moema', lat: centro.lat + 0.09, lng: centro.lng }

describe('escolherZona: bairro ou distância', () => {
  it('padrão (bairro): o bairro vence o raio', () => {
    expect(escolherZona([bairro, raio], dentro)?.id).toBe('b')
    expect(escolherZona([bairro, raio], dentro, 'bairro')?.id).toBe('b')
  })

  it('distância: o raio vence o bairro; sem ponto ou fora do raio, o bairro vale', () => {
    expect(escolherZona([bairro, raio], dentro, 'distancia')?.id).toBe('r')
    expect(escolherZona([bairro, raio], longe, 'distancia')?.id).toBe('b')
    expect(escolherZona([bairro, raio], { bairro: 'Moema' }, 'distancia')?.id).toBe('b')
  })

  it('só bairro: o resultado não depende do modo', () => {
    expect(escolherZona([bairro], dentro, 'distancia')?.id).toBe('b')
    expect(escolherZona([bairro], dentro, 'bairro')?.id).toBe('b')
    expect(escolherZona([bairro], { bairro: 'Outro' }, 'distancia')).toBeNull()
  })
})
