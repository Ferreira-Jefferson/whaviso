// InsumoLinha: mínimo e custo saem separados no texto (patricia-r3 P3: "Mínimo: 2 kgCusto: ...").
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InsumoDto } from '@/shared/contracts/_generated/estoque_insumos'
import { InsumoLinha } from './InsumoLinha'

afterEach(cleanup)

describe('InsumoLinha', () => {
  it('separa o mínimo do custo com um separador no texto', () => {
    const insumo = {
      id: 'i1', nome: 'Feijão', unidade: 'kg', quantidade_atual: 10, quantidade_minima: 2,
      custo_unitario_centavos: 500, abaixo_minimo: false, ativo: true,
    } as unknown as InsumoDto
    const { container } = render(<InsumoLinha insumo={insumo} aoMovimentar={vi.fn()} aoEditar={vi.fn()} />)
    const texto = (container.textContent ?? '').replace(/\s/g, ' ')
    expect(texto).toMatch(/Mínimo: 2 kg · Custo: R\$ 5,00 \/ kg/)
  })
})
