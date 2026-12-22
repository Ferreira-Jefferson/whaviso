// A aba do console diz qual é a tela; antes ficava com o título da última tela da loja.
import { describe, expect, it } from 'vitest'
import { tituloDaAba } from './titulo_aba'
import { NAV_OPERADOR } from './rotas_console'

describe('título da aba no console', () => {
  it('cada tela do console tem o próprio título', () => {
    for (const item of NAV_OPERADOR) {
      expect(tituloDaAba(`/plataforma/${item.caminho}`, null)).toBe(`${item.rotulo} · Console | Whaviso`)
    }
  })

  it('não confunde Acessos com Logins e não usa o nome da loja', () => {
    expect(tituloDaAba('/plataforma/acessos-login', 'Cantina')).toBe('Logins · Console | Whaviso')
  })
})
