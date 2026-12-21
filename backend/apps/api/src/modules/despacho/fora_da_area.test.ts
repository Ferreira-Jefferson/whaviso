import { describe, expect, it } from 'vitest'
import { maiorValorMotoboy, sugerirForaDaArea, type ZonaComValor } from './fora_da_area'

const zona = (nome: string, taxa: number, valor: number, centro?: { lat: number; lng: number }): ZonaComValor => ({
  loja_id: 'l', nome, tipo: centro ? 'raio' : 'bairro', taxa_cliente_centavos: taxa, valor_motoboy_centavos: valor,
  area: centro ? { centro, metros: 1000 } : null,
})

describe('sugestão de entrega fora da área', () => {
  const perto = zona('Perto', 500, 600, { lat: -23.55, lng: -46.63 })
  const longe = zona('Longe', 1500, 1800, { lat: -23.7, lng: -46.9 })
  const bairro = zona('Bairro', 900, 700)

  it('usa a taxa da zona mais próxima do endereço e o maior repasse da loja', () => {
    const s = sugerirForaDaArea([perto, longe, bairro], { lat: -23.56, lng: -46.64 })
    expect(s).toEqual({ zona_nome: 'Perto', taxa_centavos: 500, valor_motoboy_centavos: 1800 })
  })

  it('sem coordenada, usa a zona de maior taxa', () => {
    expect(sugerirForaDaArea([perto, longe, bairro], null)?.zona_nome).toBe('Longe')
  })

  it('loja sem zona não sugere nada', () => {
    expect(sugerirForaDaArea([], null)).toBeNull()
    expect(maiorValorMotoboy([])).toBe(0)
  })
})
