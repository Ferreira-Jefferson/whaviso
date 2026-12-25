// GrupoDialog: grupo novo sem nenhum item marcado avisa antes de salvar (cida-r3-003).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Peça de várias lojas, com teste próprio em shared/trazer_de_loja.
vi.mock('@/shared/trazer_de_loja', () => ({ TrazerDeLoja: () => null, AvisoSoDestaLoja: () => null }))
import { ApiError } from '@/shared/api_client'
import type { GrupoSaida } from '@/shared/contracts/_generated/cardapio'
import { GrupoDialog } from './GrupoDialog'

const criar = vi.fn(async (body?: unknown) => ({ id: body ? 'g1' : 'g1' }))
let semItens = false
let ligada = false
const definirCategoria = vi.fn(async () => ({}))
const apagar = vi.fn(async (arg: { id: string }) => ({ ok: !!arg.id }))
vi.mock('../api', () => ({
  useCriarGrupo: () => ({ mutateAsync: criar, isPending: false }),
  useApagarGrupo: () => ({ mutateAsync: apagar, isPending: false }),
  useAtualizarGrupo: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDefinirGruposDoItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDefinirGruposDaCategoria: () => ({ mutateAsync: definirCategoria, isPending: false }),
  useCardapio: () => ({
    data: {
      categorias: [
        { id: 'c1', nome: 'Marmitas', grupos: ligada ? [{ grupo_id: 'g9', ordem: 0 }] : [], itens: semItens ? [] : [{ id: 'i1', nome: 'Marmita P', grupos: [] }] },
      ],
    },
  }),
}))

describe('GrupoDialog sem item', () => {
  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(cleanup)
  beforeEach(() => {
    semItens = false
    ligada = false
    criar.mockClear()
    apagar.mockClear()
    definirCategoria.mockClear()
  })

  it('avisa no primeiro toque e só salva no segundo', async () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/Tamanho, Adicionais/), { target: { value: 'Mistura do dia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(screen.getByText(/Nenhum item marcado/)).toBeTruthy()
    expect(criar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar mesmo assim' }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
  })

  it('com item marcado salva direto, sem aviso', async () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/Tamanho, Adicionais/), { target: { value: 'Mistura' } })
    fireEvent.click(screen.getByLabelText('Marmita P'))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(/Nenhum item marcado/)).toBeNull()
  })

  it('categoria inteira: liga o grupo à categoria (cida-r9-004) e não mexe nos itens', async () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/Tamanho, Adicionais/), { target: { value: 'Mistura' } })
    fireEvent.click(screen.getByLabelText(/Categoria inteira: Marmitas/))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(definirCategoria).toHaveBeenCalledWith({ id: 'c1', grupos: [{ grupo_id: 'g1', ordem: 0 }] }))
    expect(screen.queryByText(/Nenhum item marcado/)).toBeNull()
  })

  const existente = {
    id: 'g9', nome: 'Teste', tipo: 'customizado', obrigatorio: false, min_escolhas: 0, max_escolhas: null, ativo: true, opcoes: [],
  } as unknown as GrupoSaida

  it('apaga o grupo depois de confirmar', async () => {
    const fechar = vi.fn()
    render(<GrupoDialog aberto grupo={existente} onFechar={fechar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar grupo' }))
    expect(apagar).not.toHaveBeenCalled()
    const botoes = screen.getAllByRole('button', { name: 'Apagar grupo' })
    fireEvent.click(botoes[botoes.length - 1]!)
    await waitFor(() => expect(apagar).toHaveBeenCalledWith({ id: 'g9' }))
    await waitFor(() => expect(fechar).toHaveBeenCalled())
  })

  it('mostra a mensagem da api quando não dá para apagar o grupo', async () => {
    apagar.mockRejectedValueOnce(new ApiError('grupo_tamanho_referenciado', 'Há grupos de adicional que dependem deste grupo.', 422))
    render(<GrupoDialog aberto grupo={existente} onFechar={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar grupo' }))
    const botoes = screen.getAllByRole('button', { name: 'Apagar grupo' })
    fireEvent.click(botoes[botoes.length - 1]!)
    await waitFor(() => expect(screen.getByText(/dependem deste grupo/)).toBeTruthy())
  })

  it('tipo Tamanho fixa o máximo em 1 e envia max_escolhas 1', async () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/Tamanho, Adicionais/), { target: { value: 'Tamanho' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Tipo' }), { target: { value: 'tamanho' } })
    const max = screen.getByLabelText(/Máximo de escolhas/) as HTMLInputElement
    expect(max.value).toBe('1')
    expect(max.disabled).toBe(true)
    fireEvent.click(screen.getByLabelText('Marmita P'))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
    expect(criar.mock.calls[0]?.[0]).toMatchObject({ tipo: 'tamanho', max_escolhas: 1 })
  })

  it('o botão Cancelar fecha o diálogo', () => {
    const fechar = vi.fn()
    render(<GrupoDialog aberto grupo={null} onFechar={fechar} />)
    const cancelar = screen.getByRole('button', { name: 'Cancelar' })
    expect(cancelar.getAttribute('type')).toBe('button')
    fireEvent.click(cancelar)
    expect(fechar).toHaveBeenCalledTimes(1)
  })

  it('mínimo 1 marca a escolha obrigatória; obrigatório sugere máximo 1 (cida-r5, kenji-r5)', async () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    const caixa = screen.getByLabelText('Obrigatória') as HTMLInputElement
    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '1' } })
    expect(caixa.checked).toBe(true)
    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '0' } })
    expect(caixa.checked).toBe(false)
    fireEvent.click(caixa)
    expect((screen.getByPlaceholderText('Sem limite') as HTMLInputElement).value).toBe('1')
    expect((screen.getByPlaceholderText('0') as HTMLInputElement).value).toBe('1')
  })

  it('avisa na própria tela que sem item marcado o cliente não vê o grupo', () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    expect(screen.getByText(/sem item marcado, o cliente não vê o grupo/)).toBeTruthy()
  })

  it('cardápio sem item nenhum salva o grupo direto, sem exigir item antes', async () => {
    semItens = true
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/Tamanho, Adicionais/), { target: { value: 'Mistura' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
  })

  it('avisa que grupo obrigatório sem opção deixa o item sem venda (kenji-r6-001)', () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    expect(screen.queryByText(/ainda não tem opções/)).toBeNull()
    fireEvent.click(screen.getByLabelText('Obrigatória'))
    expect(screen.getByText(/ainda não tem opções/)).toBeTruthy()
    expect(screen.getByText(/ficam sem poder ser vendidos/)).toBeTruthy()
  })

  it('Mínimo e Máximo ficam em "Mais opções"; a caixa Obrigatória é o controle principal (tema 27)', () => {
    render(<GrupoDialog aberto grupo={null} onFechar={() => {}} />)
    const resumo = screen.getByText(/Mais opções/)
    const detalhes = resumo.closest('details')
    expect(detalhes).toBeTruthy()
    expect(detalhes?.contains(screen.getByPlaceholderText('0'))).toBe(true)
    expect(detalhes?.contains(screen.getByLabelText('Obrigatória'))).toBe(false)
  })

  it('categoria que já usa o grupo pode ser desmarcada e sai do grupo ao salvar (tema 27)', async () => {
    const g = { id: 'g9', nome: 'Teste', tipo: 'customizado', obrigatorio: false, min_escolhas: 0, max_escolhas: null, ativo: true, opcoes: [] } as unknown as GrupoSaida
    ligada = true
    render(<GrupoDialog aberto grupo={g} onFechar={() => {}} />)
    const caixa = screen.getByLabelText(/Categoria inteira: Marmitas/) as HTMLInputElement
    expect(caixa.checked).toBe(true)
    expect(caixa.disabled).toBe(false)
    fireEvent.click(caixa)
    fireEvent.click(screen.getByLabelText('Marmita P'))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(definirCategoria).toHaveBeenCalledTimes(1))
    expect(definirCategoria).toHaveBeenCalledWith({ id: 'c1', grupos: [] })
  })
})
