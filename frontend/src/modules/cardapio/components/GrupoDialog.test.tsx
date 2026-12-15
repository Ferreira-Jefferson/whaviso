// GrupoDialog: grupo novo sem nenhum item marcado avisa antes de salvar (cida-r3-003).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api_client'
import type { GrupoSaida } from '@/shared/contracts/_generated/cardapio'
import { GrupoDialog } from './GrupoDialog'

const criar = vi.fn(async () => ({ id: 'g1' }))
const apagar = vi.fn(async (arg: { id: string }) => ({ ok: !!arg.id }))
vi.mock('../api', () => ({
  useCriarGrupo: () => ({ mutateAsync: criar, isPending: false }),
  useApagarGrupo: () => ({ mutateAsync: apagar, isPending: false }),
  useAtualizarGrupo: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDefinirGruposDoItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCardapio: () => ({
    data: { categorias: [{ id: 'c1', nome: 'Marmitas', grupos: [], itens: [{ id: 'i1', nome: 'Marmita P', grupos: [] }] }] },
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
    criar.mockClear()
    apagar.mockClear()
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
})
