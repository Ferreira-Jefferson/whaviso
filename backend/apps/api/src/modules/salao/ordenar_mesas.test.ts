// Ordem natural das mesas (kenji-r6-p3-02): "Mesa 2" antes de "Mesa 10". Função pura, sem banco.
import { describe, it, expect } from 'vitest'
import { ordenarMesas } from './repo'

const m = (nome: string, ativo = true) => ({ id: nome, nome, ativo })

describe('ordenarMesas', () => {
  it('ordena os números como números', () => {
    const r = ordenarMesas([m('Mesa 10'), m('Mesa 2'), m('Mesa 1'), m('Mesa 11')])
    expect(r.map((x) => x.nome)).toEqual(['Mesa 1', 'Mesa 2', 'Mesa 10', 'Mesa 11'])
  })

  it('mesas ativas vêm antes das inativas, cada grupo em ordem natural', () => {
    const r = ordenarMesas([m('Mesa 3', false), m('Mesa 10'), m('Mesa 2'), m('Mesa 1', false)])
    expect(r.map((x) => x.nome)).toEqual(['Mesa 2', 'Mesa 10', 'Mesa 1', 'Mesa 3'])
  })

  it('nomes sem número seguem a ordem alfabética', () => {
    const r = ordenarMesas([m('Varanda'), m('Balcão'), m('Mesa 2')])
    expect(r.map((x) => x.nome)).toEqual(['Balcão', 'Mesa 2', 'Varanda'])
  })
})
