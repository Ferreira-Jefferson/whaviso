// A página abre a aba pedida na URL (cida-r10-002): /pagamentos?aba=pix cai na Chave Pix.
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/tenant', () => ({ useTituloComLoja: (t: string) => t }))
vi.mock('../components/ListaPagamentos', () => ({ ListaPagamentos: () => <p>aba cobranças</p> }))
vi.mock('../components/PixConfig', () => ({ PixConfig: () => <p>aba chave pix</p> }))
vi.mock('../components/PagamentoConfig', () => ({ PagamentoConfig: () => <p>aba recebimento</p> }))

import Pagamentos from './Pagamentos'

function abrir(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Pagamentos />
    </MemoryRouter>,
  )
}

describe('Pagamentos: aba pela URL', () => {
  afterEach(cleanup)

  it('?aba=pix abre a Chave Pix', () => {
    abrir('/pagamentos?aba=pix')
    expect(screen.getByText('aba chave pix')).toBeTruthy()
  })

  it('sem parâmetro abre as Cobranças', () => {
    abrir('/pagamentos')
    expect(screen.getByText('aba cobranças')).toBeTruthy()
  })
})
