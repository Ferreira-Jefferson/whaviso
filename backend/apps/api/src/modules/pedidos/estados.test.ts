import { describe, it, expect } from 'vitest'
import { statusPedido } from '@whaviso/shared/contracts'
import { desfazEntrega, destinosDoPedido, destinosValidos, exigeMotoboy, motivoObrigatorio, permiteCancelarLinha, podeTransicionar, temEntregador } from './estados'

// Mover e livre, como kanban (decisao de 15/12/2026): qualquer etapa para qualquer outra, nas duas
// direcoes. Rascunho so vira novo; retirada nao tem saiu_entrega.
const ETAPAS = ['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue', 'problema', 'cancelado']

describe('maquina de estados do pedido', () => {
  for (const modalidade of ['entrega', 'retirada'] as const) {
    it(`matriz completa (${modalidade}): toda combinacao de->para`, () => {
      for (const de of statusPedido.options) {
        for (const para of statusPedido.options) {
          let esperado = de !== para && ETAPAS.includes(para)
          if (de === 'rascunho') esperado = para === 'novo'
          if (modalidade === 'retirada' && para === 'saiu_entrega') esperado = false
          expect(podeTransicionar(de, para, modalidade), `${modalidade} ${de}->${para}`).toBe(esperado)
        }
      }
    })
  }

  it('o dono volta o pedido em qualquer etapa', () => {
    expect(podeTransicionar('em_preparo', 'novo', 'entrega')).toBe(true)
    expect(podeTransicionar('entregue', 'em_preparo', 'entrega')).toBe(true)
    expect(podeTransicionar('saiu_entrega', 'em_preparo', 'entrega')).toBe(true)
    expect(podeTransicionar('pronto', 'novo', 'retirada')).toBe(true)
  })

  it('pular etapas para frente tambem vale', () => {
    for (const m of ['entrega', 'retirada'] as const) {
      expect(podeTransicionar('novo', 'pronto', m)).toBe(true)
      expect(podeTransicionar('em_preparo', 'entregue', m)).toBe(true)
    }
    expect(podeTransicionar('pronto', 'entregue', 'entrega')).toBe(true)
  })

  it('destinosValidos lista todas as outras etapas', () => {
    expect(destinosValidos('em_preparo', 'entrega').sort()).toEqual(['entregue', 'novo', 'pronto', 'problema', 'cancelado', 'saiu_entrega'].sort())
    expect(destinosValidos('em_preparo', 'retirada').sort()).toEqual(['entregue', 'novo', 'pronto', 'problema', 'cancelado'].sort())
    expect(destinosValidos('rascunho', 'entrega')).toEqual(['novo'])
  })

  it('desfazer a entrega so conta voltar ao fluxo; problema nao desfaz', () => {
    expect(desfazEntrega('entregue', 'pronto')).toBe(true)
    expect(desfazEntrega('entregue', 'novo')).toBe(true)
    expect(desfazEntrega('entregue', 'problema')).toBe(false)
    expect(desfazEntrega('pronto', 'novo')).toBe(false)
    expect(motivoObrigatorio('problema')).toBe(true)
    expect(motivoObrigatorio('cancelado')).toBe(true)
  })

  it('o painel so oferece saiu_entrega com motoboy atribuido', () => {
    expect(destinosDoPedido('pronto', 'entrega', false)).not.toContain('saiu_entrega')
    expect(destinosDoPedido('pronto', 'entrega', true)).toContain('saiu_entrega')
    expect(destinosDoPedido('pronto', 'retirada', false).sort()).toEqual(['cancelado', 'em_preparo', 'entregue', 'novo', 'problema'])
    expect(exigeMotoboy('saiu_entrega')).toBe(true)
    expect(exigeMotoboy('entregue')).toBe(false)
  })

  it('problema exige motivo; linha so cancela em novo/em_preparo', () => {
    expect(motivoObrigatorio('problema')).toBe(true)
    expect(motivoObrigatorio('cancelado')).toBe(true)
    expect(motivoObrigatorio('entregue')).toBe(false)
    expect(statusPedido.options.filter(permiteCancelarLinha)).toEqual(['novo', 'em_preparo'])
  })
})

describe('temEntregador', () => {
  it('motoboy atribuído ou entrega por aplicativo contam como entregador', () => {
    expect(temEntregador({ motoboy_id: 'm1', entrega_por_aplicativo: false })).toBe(true)
    expect(temEntregador({ motoboy_id: null, entrega_por_aplicativo: true })).toBe(true)
    expect(temEntregador({ motoboy_id: null, entrega_por_aplicativo: false })).toBe(false)
  })
})
