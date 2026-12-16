// helena-l8-contrato-convite: o convite do operador usa o e-mail, igual à api. O contrato antigo
// pedia user_id e o front gerado herdava o campo errado.
import { describe, expect, it } from 'vitest'
import { OperadorConvite } from './plataforma_usuarios'

describe('OperadorConvite (contrato compartilhado)', () => {
  it('aceita e-mail, nome e cargo, e normaliza o e-mail', () => {
    const r = OperadorConvite.parse({ email: '  Helena@Whaviso.LAB ', nome: ' Helena ', papel: 'suporte' })
    expect(r).toEqual({ email: 'helena@whaviso.lab', nome: 'Helena', papel: 'suporte' })
  })

  it('o cargo padrão é operador', () => {
    expect(OperadorConvite.parse({ email: 'a@b.co', nome: 'A' }).papel).toBe('operador')
  })

  it('recusa user_id no lugar do e-mail', () => {
    const r = OperadorConvite.safeParse({ user_id: '3f2b6c1e-8a44-4f4e-9d7a-1c2b3d4e5f60', nome: 'A' })
    expect(r.success).toBe(false)
  })

  it('recusa e-mail inválido', () => {
    expect(OperadorConvite.safeParse({ email: 'sem-arroba', nome: 'A' }).success).toBe(false)
  })
})
