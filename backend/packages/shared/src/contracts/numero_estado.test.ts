import { describe, expect, it } from 'vitest'
import { ESTADOS_NUMERO, estadoDaConta, estadoDoNumero, estadoPorCodigo } from './numero_estado'

describe('estado do número', () => {
  it('resolve o estado de um número com código, rótulo e tom', () => {
    expect(estadoDoNumero(null).codigo).toBe('sem_numero')
    expect(estadoDoNumero({ status: 'conectado', verificado: true })).toEqual(ESTADOS_NUMERO.ok)
    expect(estadoDoNumero({ status: 'conectado', verificado: false }).codigo).toBe('atencao')
    expect(estadoDoNumero({ status: 'pausado', verificado: true })).toEqual({
      codigo: 'pausado',
      rotulo: 'Número pausado',
      tom: 'atencao',
    })
    expect(estadoDoNumero({ status: 'removido', verificado: true }).codigo).toBe('removido')
  })

  it('na conta, pausado vence sem número e o conectado verificado vence o pendente', () => {
    expect(estadoDaConta([]).codigo).toBe('sem_numero')
    expect(estadoDaConta([{ status: 'removido', verificado: true }]).codigo).toBe('sem_numero')
    expect(estadoDaConta([{ status: 'pausado', verificado: true }]).codigo).toBe('pausado')
    expect(
      estadoDaConta([
        { status: 'conectado', verificado: false },
        { status: 'conectado', verificado: true },
      ]).codigo,
    ).toBe('ok')
    expect(estadoDaConta([{ status: 'conectado', verificado: false }]).codigo).toBe('atencao')
  })

  it('todo código tem entrada no mapa', () => {
    for (const c of Object.keys(ESTADOS_NUMERO) as (keyof typeof ESTADOS_NUMERO)[]) {
      expect(estadoPorCodigo(c).codigo).toBe(c)
    }
  })
})
