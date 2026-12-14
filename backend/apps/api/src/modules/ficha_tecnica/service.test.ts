// Regra pura do custo da ficha (sem banco).
import { describe, it, expect } from 'vitest'
import { calcularCustoFicha } from './service'

describe('calcularCustoFicha', () => {
  it('bolo de aniversario: soma os insumos e calcula a margem sobre o preco', () => {
    // farinha 1 kg a R$ 5,00; acucar 0,5 kg a R$ 6,00; ovos 12 a R$ 0,75; chocolate 0,3 kg a R$ 45,00
    const r = calcularCustoFicha(
      [
        { insumo_id: 'a', quantidade: 1, custo_unitario_centavos: 500 },
        { insumo_id: 'b', quantidade: 0.5, custo_unitario_centavos: 600 },
        { insumo_id: 'c', quantidade: 12, custo_unitario_centavos: 75 },
        { insumo_id: 'd', quantidade: 0.3, custo_unitario_centavos: 4500 },
      ],
      12000,
    )
    expect(r.custo_total_centavos).toBe(500 + 300 + 900 + 1350)
    expect(r.margem_centavos).toBe(12000 - 3050)
    expect(r.margem_percentual).toBe(74.6)
    expect(r.insumos_sem_custo).toBe(0)
  })

  it('arredonda ao centavo e marca insumo sem custo', () => {
    const r = calcularCustoFicha(
      [
        { insumo_id: 'a', quantidade: 0.333, custo_unitario_centavos: 100 },
        { insumo_id: 'b', quantidade: 1, custo_unitario_centavos: null },
      ],
      1000,
    )
    expect(r.linhas[0]?.custo_centavos).toBe(33)
    expect(r.linhas[1]?.custo_centavos).toBeNull()
    expect(r.insumos_sem_custo).toBe(1)
  })

  it('sem linhas ou sem preco nao inventa margem', () => {
    expect(calcularCustoFicha([], 1000).margem_centavos).toBeNull()
    expect(
      calcularCustoFicha([{ insumo_id: 'a', quantidade: 1, custo_unitario_centavos: 10 }], 0).margem_percentual,
    ).toBeNull()
  })
})
