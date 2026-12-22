// Nova pessoa (cargo motoboy): aviso de motoboy repetido. Mesmo nome na mesma loja exige
// confirmação explícita; mesmo nome em outra loja oferece o cadastro existente.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/shared/ui'

const L1 = '11111111-1111-4111-8111-111111111111'
const L2 = '22222222-2222-4222-8222-222222222222'
const GRUPO = '33333333-3333-4333-8333-333333333333'

vi.mock('@/shared/tenant', () => ({ useLojaAtiva: () => ({ id: L2, nome: 'Vó Lurdes' }), usePodeNaLojaAtiva: () => true }))

const buscar = vi.fn()
const criar = vi.fn(async () => ({ id: 'p1' }))
const usar = vi.fn(async () => undefined)
const criarCargo = vi.fn(async (b: { nome: string }) => ({ id: 'c-novo', nome: b.nome }))
vi.mock('../api', () => ({
  useCargos: () => ({ isError: false, data: { itens: [{ id: 'c1', chave: 'motoboy', nome: 'Motoboy', ativo: true }] } }),
  useCriarCargo: () => ({ isPending: false, mutateAsync: criarCargo }),
  useBuscarMotoboyParecido: () => buscar,
  useCriarPessoa: () => ({ isPending: false, mutateAsync: criar }),
  useUsarMotoboyExistente: () => ({ isPending: false, mutateAsync: usar }),
  useDefinirEntrega: () => ({ isPending: false, mutateAsync: vi.fn(async () => undefined) }),
  useAtualizarPessoa: () => ({ isPending: false, mutateAsync: vi.fn(), mutate: vi.fn() }),
  usePessoaDetalhe: () => ({ isPending: false, isError: false, data: undefined }),
}))

import { PessoaDialog } from './PessoaDialog'

const bruno = (lojas: Array<{ loja_id: string; loja_nome: string }>, nestaLoja: boolean) => ({
  id: GRUPO,
  nome: 'Bruno',
  veiculo: 'moto',
  nestaLoja,
  lojas: lojas.map((l) => ({ ...l, motoboy_id: l.loja_id, pessoa_id: null, ativo: true, pode_gerir: true })),
})

function abrir() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <PessoaDialog aberto pessoaId={null} aoFechar={vi.fn()} />
      </ToastProvider>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByPlaceholderText(/nome/i) as HTMLInputElement, { target: { value: 'Bruno' } })
  fireEvent.click(screen.getByRole('button', { name: /^Cadastrar$/ }))
}

describe('PessoaDialog: motoboy repetido', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => {
    buscar.mockReset()
    criar.mockClear()
    usar.mockClear()
    criarCargo.mockClear()
  })
  afterEach(cleanup)

  it('mesmo nome nesta loja: avisa, não cadastra e só segue com a confirmação "É outra pessoa"', async () => {
    buscar.mockResolvedValue([bruno([{ loja_id: L2, loja_nome: 'Vó Lurdes' }], true)])
    abrir()
    await screen.findByText(/Já existe um motoboy chamado Bruno nesta loja/)
    expect(screen.getByText(/Atende também em/)).toBeTruthy()
    expect(criar).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: /Ver os motoboys da conta/ }).getAttribute('href')).toBe('/motoboys')
    fireEvent.click(screen.getByRole('button', { name: /É outra pessoa: cadastrar mesmo assim/ }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
  })

  it('mesmo nome em outra loja: oferece usar o cadastro existente', async () => {
    buscar.mockResolvedValue([bruno([{ loja_id: L1, loja_nome: 'Kenji Sushi Bar' }], false)])
    abrir()
    await screen.findByText(/Já existe na sua conta um motoboy chamado Bruno, que atende em Kenji Sushi Bar/)
    expect(screen.queryByRole('link', { name: /Ver os motoboys da conta/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Usar o cadastro existente/ }))
    await waitFor(() => expect(usar).toHaveBeenCalledWith({ grupoId: GRUPO, lojaId: L2 }))
    expect(criar).not.toHaveBeenCalled()
  })

  it('sem nome parecido: cadastra direto', async () => {
    buscar.mockResolvedValue([])
    abrir()
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
  })

  it('cargo é campo livre: texto novo cria o cargo da loja e cadastra com ele', async () => {
    buscar.mockResolvedValue([])
    render(
      <MemoryRouter>
        <ToastProvider>
          <PessoaDialog aberto pessoaId={null} aoFechar={vi.fn()} />
        </ToastProvider>
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByPlaceholderText(/nome/i) as HTMLInputElement, { target: { value: 'Lia' } })
    fireEvent.change(screen.getByLabelText('Cargo') as HTMLInputElement, { target: { value: 'Confeiteira' } })
    expect(document.querySelector('#sugestoes-cargo option[value="Atendente"]')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Cadastrar$/ }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
    expect(criarCargo).toHaveBeenCalledWith({ nome: 'Confeiteira' })
    expect(criar).toHaveBeenCalledWith(expect.objectContaining({ cargo_id: 'c-novo' }))
  })

  it('cargo igual a um existente (sem diferenciar maiúscula) usa o cargo, sem criar outro', async () => {
    buscar.mockResolvedValue([])
    render(
      <MemoryRouter>
        <ToastProvider>
          <PessoaDialog aberto pessoaId={null} aoFechar={vi.fn()} />
        </ToastProvider>
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByPlaceholderText(/nome/i) as HTMLInputElement, { target: { value: 'Rui' } })
    fireEvent.change(screen.getByLabelText('Cargo') as HTMLInputElement, { target: { value: 'motoboy' } })
    fireEvent.click(screen.getByRole('button', { name: /^Cadastrar$/ }))
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1))
    expect(criarCargo).not.toHaveBeenCalled()
    expect(criar).toHaveBeenCalledWith(expect.objectContaining({ cargo_id: 'c1' }))
  })
})
