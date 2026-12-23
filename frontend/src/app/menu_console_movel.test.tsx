// Menu do console no celular: avisa que há mais itens e o atalho do conteúdo leva o foco ao <main>.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router'
import { MenuConsoleMovel } from './layouts/MenuConsoleMovel'
import { PularConteudo } from '@/shared/ui/PularConteudo'

describe('menu do console no celular', () => {
  afterEach(cleanup)

  function montar() {
    render(
      <MemoryRouter>
        <MenuConsoleMovel>
          <a href="/plataforma/painel">Painel</a>
        </MenuConsoleMovel>
      </MemoryRouter>,
    )
    return screen.getByRole('navigation', { name: 'Console do operador' })
  }

  /** jsdom não calcula layout: as medidas do trilho são postas à mão. */
  function medidas(nav: HTMLElement, scrollLeft: number) {
    Object.defineProperty(nav, 'scrollWidth', { configurable: true, value: 900 })
    Object.defineProperty(nav, 'clientWidth', { configurable: true, value: 390 })
    nav.scrollLeft = scrollLeft
    fireEvent.scroll(nav)
  }

  it('sem sobra não mostra seta', () => {
    montar()
    expect(screen.queryByTestId('menu-antes')).toBeNull()
    expect(screen.queryByTestId('menu-depois')).toBeNull()
  })

  it('mostra a seta do lado onde há itens escondidos', () => {
    const nav = montar()
    medidas(nav, 0)
    expect(screen.queryByTestId('menu-antes')).toBeNull()
    expect(screen.getByTestId('menu-depois')).toBeTruthy()

    medidas(nav, 510)
    expect(screen.getByTestId('menu-antes')).toBeTruthy()
    expect(screen.queryByTestId('menu-depois')).toBeNull()
  })

  it('o atalho leva o foco ao conteúdo sem mudar a URL', () => {
    render(
      <>
        <PularConteudo />
        <main id="conteudo" tabIndex={-1} />
      </>,
    )
    fireEvent.click(screen.getByRole('link', { name: 'Pular para o conteúdo' }))
    expect(document.activeElement).toBe(document.querySelector('main'))
    expect(location.hash).toBe('')
  })
})
