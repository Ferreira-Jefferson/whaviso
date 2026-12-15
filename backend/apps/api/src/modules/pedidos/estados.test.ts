import { describe, it, expect } from 'vitest'
import { statusPedido, modalidadePedido } from '@whaviso/shared/contracts'
import { destinosDoPedido, destinosValidos, exigeMotoboy, motivoObrigatorio, permiteCancelarLinha, podeTransicionar } from './estados'

// Matriz esperada. Todo pedido passa por `pronto`. Retirada difere: sem saiu_entrega, e
// pronto -> entregue ("cliente retirou"). Entrega: pronto -> saiu_entrega (so com motoboy).
// `entregue -> problema` vale nas duas (reclamacao depois da entrega).
const ENTREGA: Record<string, string[]> = {
  rascunho: ['novo'],
  novo: ['em_preparo', 'problema'],
  em_preparo: ['pronto', 'problema'],
  pronto: ['saiu_entrega', 'problema'],
  saiu_entrega: ['entregue', 'problema'],
  entregue: ['problema'],
  problema: ['em_preparo', 'pronto', 'saiu_entrega', 'entregue'],
}
const RETIRADA: Record<string, string[]> = {
  rascunho: ['novo'],
  novo: ['em_preparo', 'problema'],
  em_preparo: ['pronto', 'problema'],
  pronto: ['entregue', 'problema'],
  saiu_entrega: ['entregue', 'problema'], // legado: retirada que ja estava em saiu_entrega
  entregue: ['problema'],
  problema: ['em_preparo', 'pronto', 'entregue'],
}

describe('maquina de estados do pedido', () => {
  for (const [modalidade, matriz] of [['entrega', ENTREGA], ['retirada', RETIRADA]] as const) {
    it(`matriz completa (${modalidade}): toda combinacao de->para`, () => {
      for (const de of statusPedido.options) {
        for (const para of statusPedido.options) {
          const esperado = matriz[de]!.includes(para)
          expect(podeTransicionar(de, para, modalidade), `${modalidade} ${de}->${para}`).toBe(esperado)
        }
      }
    })
  }

  it('nao ha retrocesso fora de problema', () => {
    expect(podeTransicionar('em_preparo', 'novo', 'entrega')).toBe(false)
    expect(podeTransicionar('entregue', 'em_preparo', 'entrega')).toBe(false)
    expect(podeTransicionar('saiu_entrega', 'em_preparo', 'entrega')).toBe(false)
  })

  it('destinosValidos acompanha a matriz', () => {
    for (const m of modalidadePedido.options) {
      for (const de of statusPedido.options) {
        const esperado = [...(m === 'entrega' ? ENTREGA : RETIRADA)[de]!].sort()
        expect(destinosValidos(de, m).sort()).toEqual(esperado)
      }
    }
  })

  it('a cozinha nao pula o pronto: em_preparo nao vai a saiu_entrega nem a entregue', () => {
    for (const m of ['entrega', 'retirada'] as const) {
      expect(podeTransicionar('em_preparo', 'saiu_entrega', m)).toBe(false)
      expect(podeTransicionar('em_preparo', 'entregue', m)).toBe(false)
    }
  })

  it('entrega pronta nao vai a entregue sem sair; retirada pronta vai direto', () => {
    expect(podeTransicionar('pronto', 'entregue', 'entrega')).toBe(false)
    expect(podeTransicionar('pronto', 'entregue', 'retirada')).toBe(true)
    expect(podeTransicionar('pronto', 'saiu_entrega', 'retirada')).toBe(false)
  })

  it('pedido entregue aceita problema e nada alem disso', () => {
    expect(destinosValidos('entregue', 'entrega')).toEqual(['problema'])
    expect(destinosValidos('entregue', 'retirada')).toEqual(['problema'])
    expect(motivoObrigatorio('problema')).toBe(true)
  })

  it('o painel so oferece saiu_entrega com motoboy atribuido', () => {
    expect(destinosDoPedido('pronto', 'entrega', false)).toEqual(['problema'])
    expect(destinosDoPedido('pronto', 'entrega', true).sort()).toEqual(['problema', 'saiu_entrega'])
    expect(destinosDoPedido('pronto', 'retirada', false).sort()).toEqual(['entregue', 'problema'])
    expect(exigeMotoboy('saiu_entrega')).toBe(true)
    expect(exigeMotoboy('entregue')).toBe(false)
  })

  it('problema exige motivo; linha so cancela em novo/em_preparo', () => {
    expect(motivoObrigatorio('problema')).toBe(true)
    expect(motivoObrigatorio('entregue')).toBe(false)
    expect(statusPedido.options.filter(permiteCancelarLinha)).toEqual(['novo', 'em_preparo'])
  })
})
