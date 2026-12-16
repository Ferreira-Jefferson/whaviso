// Joana (L12B): a aba Itens só aparece para quem tem estoque_itens:ver; a api nega o resto com 403.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

let pode = true
vi.mock('@/shared/tenant', () => ({ usePodeNaLojaAtiva: () => pode }))
vi.mock('../api', () => ({
  useInsumos: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
}))
vi.mock('../components/InsumoLinha', () => ({ InsumoLinha: () => null }))
vi.mock('../components/InsumoDialog', () => ({ InsumoDialog: () => null }))
vi.mock('../components/MovimentoDialog', () => ({ MovimentoDialog: () => null }))
vi.mock('../components/FichaTecnicaEditor', () => ({ FichaTecnicaEditor: () => null }))
vi.mock('../components/ItensEstoque', () => ({ ItensEstoque: () => null }))

import Estoque from './Estoque'

describe('Estoque: abas por permissão', () => {
  afterEach(cleanup)

  it('sem estoque_itens:ver a aba Itens não aparece', () => {
    pode = false
    render(<Estoque />)
    expect(screen.getByText('Insumos')).toBeTruthy()
    expect(screen.queryByText('Itens')).toBeNull()
  })

  it('com estoque_itens:ver a aba Itens aparece', () => {
    pode = true
    render(<Estoque />)
    expect(screen.getByText('Itens')).toBeTruthy()
  })
})
