// O título da aba diz a tela e a loja ativa, para o dono com várias abas saber qual é qual (tema 26).
import { describe, expect, it } from 'vitest'
import { tituloDaAba } from './titulo_aba'
import { ROTAS } from './rotas'

describe('tituloDaAba', () => {
  it('junta o rótulo da tela e o nome da loja ativa', () => {
    const cardapio = ROTAS.find((r) => r.caminho === 'cardapio')!
    expect(tituloDaAba('/cardapio', 'Kenji Sushi Bar')).toBe(`${cardapio.rotulo} · Kenji Sushi Bar | Whaviso`)
  })

  it('vale para subrotas e toda tela do registry traz a loja', () => {
    for (const r of ROTAS) expect(tituloDaAba(`/${r.caminho}/x`, 'Loja Z')).toContain('Loja Z')
  })

  it('sem loja ou sem tela conhecida, o título encolhe sem sobrar separador', () => {
    expect(tituloDaAba('/inexistente', null)).toBe('Whaviso')
    expect(tituloDaAba('/inexistente', 'Loja Z')).toBe('Loja Z | Whaviso')
  })
})
