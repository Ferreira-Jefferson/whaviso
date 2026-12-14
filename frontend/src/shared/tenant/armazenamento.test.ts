// A loja ativa e por aba: sessionStorage vence; localStorage e so o valor inicial de aba nova.
import { beforeEach, describe, expect, it } from 'vitest'
import { lerLojaSalva, salvarLoja } from './armazenamento'

describe('armazenamento da loja ativa', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
  })

  it('aba nova usa a última escolha global', () => {
    localStorage.setItem('whaviso:loja-ativa:u1', 'loja-b')
    expect(lerLojaSalva('u1')).toBe('loja-b')
  })

  it('F5 mantém a loja da aba mesmo que outra aba tenha trocado o padrão global', () => {
    salvarLoja('u1', 'loja-a')
    localStorage.setItem('whaviso:loja-ativa:u1', 'loja-b')
    expect(lerLojaSalva('u1')).toBe('loja-a')
  })

  it('salvar grava na aba e no padrão global', () => {
    salvarLoja('u1', 'loja-c')
    expect(sessionStorage.getItem('whaviso:loja-ativa:u1')).toBe('loja-c')
    expect(localStorage.getItem('whaviso:loja-ativa:u1')).toBe('loja-c')
  })
})
