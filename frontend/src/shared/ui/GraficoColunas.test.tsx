import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GraficoColunas } from './GraficoColunas'

const dados = [
  { chave: '1', rotulo: '1h', valor: 2, dica: '1h: 2 pedidos' },
  { chave: '2', rotulo: '2h', valor: 8, dica: '2h: 8 pedidos', destaque: true },
]

const colunas = () => [...document.querySelectorAll<HTMLElement>('[data-coluna]')]
const barra = (i: number) => colunas()[i]!.firstElementChild as HTMLElement
const plot = () => screen.getByRole('group', { name: /use as setas/ })
const balao = () => screen.getByRole('status').textContent

describe('GraficoColunas', () => {
  afterEach(cleanup)

  it('tem nome acessível, lê todas as dicas e mostra o maior valor no topo', () => {
    render(<GraficoColunas resumo="Pedidos por hora" dados={dados} topo="maximo" />)
    expect(screen.getByRole('group', { name: 'Pedidos por hora' }).textContent).toContain('máx 8')
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['1h: 2 pedidos', '2h: 8 pedidos'])
    expect(barra(0).style.height).toBe('25%')
    expect(barra(0).style.opacity).toBe('0.82')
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
    expect(barra(1).style.backgroundColor).toBe('var(--color-dourado)')
    expect(barra(0).style.opacity).toBe('1')
  })

  it('mostra a dica no toque e sai com o foco', () => {
    render(<GraficoColunas resumo="Pedidos por hora" dados={dados} />)
    expect(balao()).toBe('')
    fireEvent.click(colunas()[0]!)
    expect(balao()).toBe('1h: 2 pedidos')
    fireEvent.blur(plot())
    expect(balao()).toBe('')
  })

  it('é uma parada só de Tab e as setas andam entre as colunas', () => {
    const { container } = render(<GraficoColunas resumo="Pedidos por hora" dados={dados} />)
    expect(container.querySelectorAll('[tabindex]')).toHaveLength(1)
    fireEvent.focus(plot())
    expect(balao()).toBe('2h: 8 pedidos')
    fireEvent.keyDown(plot(), { key: 'ArrowLeft' })
    expect(balao()).toBe('1h: 2 pedidos')
    fireEvent.keyDown(plot(), { key: 'ArrowLeft' })
    expect(balao()).toBe('1h: 2 pedidos')
    fireEvent.keyDown(plot(), { key: 'End' })
    expect(balao()).toBe('2h: 8 pedidos')
    fireEvent.keyDown(plot(), { key: 'Escape' })
    expect(balao()).toBe('')
  })
})
