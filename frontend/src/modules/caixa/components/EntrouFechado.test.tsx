// Tema 17: o que entrou com o caixa fechado vira uma linha marcada no caixa novo.
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { EntrouFechado } from './ResumoSessao'

const base = { qtd: 2, total_centavos: 15300, incluido: true, qtd_entregues: 2, total_entregues_centavos: 15300 }

describe('EntrouFechado', () => {
  afterEach(cleanup)

  it('mostra a linha marcada com o valor que entrou com o caixa fechado', () => {
    const { container } = render(<EntrouFechado antes={base} />)
    expect(container.textContent).toContain('Entrou com o caixa fechado')
    expect(container.textContent).toContain('2 pedidos desde o último fechamento')
  })

  it('não mostra nada sem valor ou quando ainda não foi incluído', () => {
    expect(render(<EntrouFechado antes={{ ...base, total_centavos: 0, qtd: 0 }} />).container.textContent).toBe('')
    cleanup()
    expect(render(<EntrouFechado antes={{ ...base, incluido: false }} />).container.textContent).toBe('')
  })
})
