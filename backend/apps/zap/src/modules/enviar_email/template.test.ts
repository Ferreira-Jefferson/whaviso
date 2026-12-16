import { describe, it, expect } from 'vitest'
import { renderizar } from './template'

describe('template estoque_minimo', () => {
  it('diz o insumo, a loja e os saldos, sem travessão', () => {
    const r = renderizar('estoque_minimo', 'dono@exemplo.com', {
      insumo: 'Farinha', unidade: 'kg', loja: 'Padaria Sol', quantidade_atual: '2.000', quantidade_minima: 2,
    })
    expect(r).not.toBeNull()
    expect(r!.para).toBe('dono@exemplo.com')
    expect(r!.assunto).toBe('Estoque no mínimo: Farinha')
    expect(r!.texto).toContain('Farinha')
    expect(r!.texto).toContain('Padaria Sol')
    expect(r!.texto).toContain('Saldo agora: 2 kg. Mínimo definido: 2 kg.')
    expect(r!.texto).not.toContain('—')
  })

  it('payload vazio ainda renderiza', () => {
    expect(renderizar('estoque_minimo', 'a@b.co', null)).not.toBeNull()
  })

  it('template desconhecido devolve null', () => {
    expect(renderizar('nada', 'a@b.co', {})).toBeNull()
  })
})
