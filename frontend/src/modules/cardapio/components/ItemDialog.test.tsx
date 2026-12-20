// ItemDialog: o switch "Só por encomenda" vai no corpo do item (leva 9) e o preço é obrigatório (leva 10).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ItemDialog } from './ItemDialog'

let gruposMock: unknown[] = []
const criar = vi.fn<(corpo: unknown) => Promise<{ id: string }>>(async () => ({ id: 'i1' }))
const atualizar = vi.fn<(p: unknown) => Promise<{ id: string }>>(async () => ({ id: 'i1' }))
vi.mock('../api', () => ({
  useCriarItem: () => ({ mutateAsync: criar, isPending: false }),
  useAtualizarItem: () => ({ mutateAsync: atualizar, isPending: false }),
  useDefinirGruposDoItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGrupos: () => ({ data: gruposMock }),
}))

const categorias = [{ id: 'c1', nome: 'Bolos', grupos: [] }]

describe('ItemDialog: só por encomenda', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)
  beforeEach(() => {
    gruposMock = []
    criar.mockClear()
    atualizar.mockClear()
  })

  it('mostra a ajuda e envia so_encomenda ao criar', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    expect(screen.getByText(/só consegue pedir este item para outro dia/i)).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Bolo de festa' } })
    fireEvent.change(screen.getByPlaceholderText('R$ 0,00'), { target: { value: '120' } })
    fireEvent.click(screen.getByLabelText(/Só por encomenda/i))
    fireEvent.click(screen.getByRole('button', { name: /salvar|criar|adicionar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
    expect(criar.mock.calls[0]![0]).toMatchObject({ nome: 'Bolo de festa', so_encomenda: true, preco_centavos: 12000 })
  })

  it('sem marcar, envia so_encomenda false', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Coxinha' } })
    fireEvent.change(screen.getByPlaceholderText('R$ 0,00'), { target: { value: '8' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar|criar|adicionar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
    expect(criar.mock.calls[0]![0]).toMatchObject({ so_encomenda: false })
  })

  it('item novo abre com o preço vazio e não salva sem preço', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    expect((screen.getByPlaceholderText('R$ 0,00') as HTMLInputElement).value).toBe('')
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Teste' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(screen.getByText(/Informe o preço do item/)).toBeTruthy())
    expect(criar).not.toHaveBeenCalled()
  })

  it('salva sem preço quando ele vem dos tamanhos marcados', async () => {
    gruposMock = [
      {
        id: 'g1',
        nome: 'Tamanho do bolo',
        tipo: 'tamanho',
        obrigatorio: true,
        min_escolhas: 1,
        max_escolhas: 1,
        aplica_a_opcao_id: null,
        ativo: true,
        ordem: 0,
        opcoes: [{ id: 'o1', preco_centavos: 4000, disponivel: true }],
      },
    ]
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Bolo' } })
    fireEvent.click(screen.getByLabelText(/Tamanho do bolo/))
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
    expect(criar.mock.calls[0]![0]).toMatchObject({ preco_centavos: 0, preco_por_tamanho: true })
  })

  it('preço 0 digitado sem tamanhos não salva', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Brinde' } })
    fireEvent.change(screen.getByPlaceholderText('R$ 0,00'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(screen.getByText(/Informe o preço do item/)).toBeTruthy())
    expect(criar).not.toHaveBeenCalled()
  })

  it('item novo já vem com os grupos que a categoria dá, marcados', () => {
    gruposMock = [
      { id: 'g1', nome: 'Borda', tipo: 'customizado', obrigatorio: false, min_escolhas: 0, max_escolhas: null, aplica_a_opcao_id: null, ativo: true, ordem: 0, opcoes: [] },
      { id: 'g2', nome: 'Molho', tipo: 'customizado', obrigatorio: false, min_escolhas: 0, max_escolhas: null, aplica_a_opcao_id: null, ativo: true, ordem: 1, opcoes: [] },
    ]
    const cats = [{ id: 'c1', nome: 'Pizzas', grupos: ['g1'] }]
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={cats} onFechar={vi.fn()} />)
    expect((screen.getByLabelText(/Borda/) as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText(/Molho/) as HTMLInputElement).checked).toBe(false)
  })
})

describe('ItemDialog: preço muito alto pede confirmação (kenji-r10-p3-03)', () => {
  afterEach(cleanup)
  beforeEach(() => {
    gruposMock = []
    criar.mockClear()
  })

  it('3200 não salva no primeiro clique, mostra o valor e salva no segundo', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Temaki' } })
    fireEvent.change(screen.getByPlaceholderText('R$ 0,00'), { target: { value: '3200' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(screen.getByText(/Confira o preço: R\$\s3\.200,00/)).toBeTruthy())
    expect(criar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
    expect(criar.mock.calls[0]![0]).toMatchObject({ preco_centavos: 320000 })
  })

  it('corrigir o preço apaga o aviso e a confirmação vale só para o valor confirmado (patricia-r11-002)', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Kit festa' } })
    fireEvent.change(screen.getByPlaceholderText('R$ 0,00'), { target: { value: '1000' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(screen.getByText(/Confira o preço: R\$\s1\.000,00/)).toBeTruthy())
    fireEvent.change(screen.getByPlaceholderText('R$ 0,00'), { target: { value: '150' } })
    expect(screen.queryByText(/Confira o preço/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
    expect(criar.mock.calls[0]![0]).toMatchObject({ preco_centavos: 15000 })
  })

  it('preço normal salva direto', async () => {
    render(<ItemDialog aberto item={null} categoriaIdInicial="c1" categorias={categorias} onFechar={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Pizza margherita'), { target: { value: 'Temaki' } })
    fireEvent.change(screen.getByPlaceholderText('R$ 0,00'), { target: { value: '32' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(criar).toHaveBeenCalled())
  })
})
