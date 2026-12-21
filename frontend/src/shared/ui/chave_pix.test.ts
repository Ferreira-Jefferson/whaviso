import { describe, expect, it } from 'vitest'
import { inferirChavePix } from './chave_pix'

describe('inferirChavePix', () => {
  it('e-mail, aleatória e CNPJ', () => {
    expect(inferirChavePix('loja@exemplo.com.br').tipo).toBe('email')
    expect(inferirChavePix('123e4567-e89b-42d3-a456-426614174000').tipo).toBe('aleatoria')
    expect(inferirChavePix('11.222.333/0001-81').tipo).toBe('cnpj')
  })

  it('telefone com +55 ou com 55 na frente', () => {
    expect(inferirChavePix('+5511999998888')).toMatchObject({ tipo: 'telefone', chave: '+5511999998888' })
    expect(inferirChavePix('5511999998888').tipo).toBe('telefone')
  })

  it('11 dígitos que não fecham como CPF viram celular com +55, sem perguntar', () => {
    expect(inferirChavePix('11999998888')).toEqual({ tipo: 'telefone', chave: '+5511999998888', ambigua: false })
    expect(inferirChavePix('(11) 99999-8888')).toMatchObject({ tipo: 'telefone', chave: '+5511999998888' })
  })

  it('11 dígitos com CPF válido e sem pontuação perguntam; a resposta resolve', () => {
    expect(inferirChavePix('52998224725')).toEqual({ tipo: null, chave: '52998224725', ambigua: true })
    expect(inferirChavePix('52998224725', 'cpf')).toMatchObject({ tipo: 'cpf', ambigua: false })
    expect(inferirChavePix('52998224725', 'telefone')).toMatchObject({ tipo: 'telefone', chave: '+5552998224725' })
  })

  it('CPF com pontuação é CPF, sem perguntar', () => {
    expect(inferirChavePix('529.982.247-25')).toEqual({ tipo: 'cpf', chave: '529.982.247-25', ambigua: false })
  })

  it('texto incompleto não decide', () => {
    expect(inferirChavePix('').tipo).toBeNull()
    expect(inferirChavePix('12345').tipo).toBeNull()
    expect(inferirChavePix('abc@').tipo).toBeNull()
  })
})
