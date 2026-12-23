import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GraficoColunas } from './GraficoColunas'

const dados = [
  { chave: '1', rotulo: '1h', valor: 2, dica: '1h: 2 pedidos' },
  { chave: '2', rotulo: '2h', valor: 8, dica: '2h: 8 pedidos', destaque: true },
]

const barra = (dica: string) => screen.getByTitle(dica).firstElementChild as HTMLElement

describe('GraficoColunas', () => {
  afterEach(cleanup)

  it('tem nome acessível, dica por coluna e o maior valor no topo', () => {
    render(<GraficoColunas resumo="Pedidos por hora" dados={dados} topo="maximo" />)
    expect(screen.getByRole('img', { name: 'Pedidos por hora' }).textContent).toContain('máx 8')
    expect(barra('1h: 2 pedidos').style.height).toBe('25%')
    expect(barra('1h: 2 pedidos').style.opacity).toBe('0.82')
  })

  it('com cor de destaque, pinta a coluna e não esmaece as outras', () => {
    render(
      <GraficoColunas
        resumo="Custo por dia"
        dados={dados}
        corDestaque="var(--color-dourado)"
        topo={{ rotulo: 'Maior custo no dia', valor: 'R$ 8,00' }}
      />,
    )
    expect(screen.getByText('R$ 8,00')).toBeTruthy()
    expect(barra('2h: 8 pedidos').style.backgroundColor).toBe('var(--color-dourado)')
    expect(barra('1h: 2 pedidos').style.opacity).toBe('1')
  })
})
