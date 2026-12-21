import { describe, expect, it } from 'vitest'
import { ROTULO_SEM_NOME, rotuloCliente } from './rotulo_cliente'

describe('rotuloCliente', () => {
  it('usa o nome quando existe', () => {
    expect(rotuloCliente('Maria Souza', '1234')).toBe('Maria Souza')
  })

  it('sem nome e sem final devolve o rótulo fixo', () => {
    expect(rotuloCliente(null)).toBe(ROTULO_SEM_NOME)
    expect(rotuloCliente('   ', null)).toBe('Cliente sem nome')
    expect(rotuloCliente(undefined, '')).toBe('Cliente sem nome')
  })

  it('sem nome e com final acrescenta o final do telefone', () => {
    expect(rotuloCliente(null, '1234')).toBe('Cliente sem nome · final 1234')
    expect(rotuloCliente('', '(11) 91234-5678')).toBe('Cliente sem nome · final 5678')
  })
})
