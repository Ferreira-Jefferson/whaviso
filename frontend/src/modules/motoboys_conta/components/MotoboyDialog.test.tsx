// MotoboyDialog: cadastro e edição do motoboy na tela Motoboys.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api_client'
import { ToastProvider } from '@/shared/ui'

const mutar = vi.fn()
let detalhe: { isPending: boolean; isError: boolean; data?: unknown; refetch: () => void } = {
  isPending: false, isError: false, data: undefined, refetch: vi.fn(),
}
// O link do motoboy tem teste próprio (LinkMotoboy.test.tsx); aqui a api é toda simulada.
vi.mock('@/shared/tenant', () => ({ useTenant: () => ({ lojas: [{ id: 'a' }, { id: 'b' }], lojaAtiva: null }) }))
vi.mock('./LinkMotoboy', () => ({ LinkMotoboy: () => null }))
vi.mock('../api', () => ({
  useSalvarMotoboy: () => ({ mutate: mutar, isPending: false }),
  useDetalheMotoboy: () => detalhe,
  useMotoboysConta: () => ({ data: { itens: [], lojas: [] } }),
}))

import { MotoboyDialog } from './MotoboyDialog'

const L1 = '11111111-1111-4111-8111-111111111111'
const L2 = '22222222-2222-4222-8222-222222222222'
const P1 = '44444444-4444-4444-8444-444444444444'

function montar(props: Partial<React.ComponentProps<typeof MotoboyDialog>> = {}) {
  const aoFechar = vi.fn()
  render(
    <MemoryRouter>
      <ToastProvider>
        <MotoboyDialog
          aberto
          aoFechar={aoFechar}
          lojas={[{ id: L1, nome: 'Marmitaria' }]}
          editar={null}
          {...props}
        />
      </ToastProvider>
    </MemoryRouter>,
  )
  return aoFechar
}

describe('MotoboyDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => {
    mutar.mockReset()
    detalhe = { isPending: false, isError: false, data: undefined, refetch: vi.fn() }
  })
  afterEach(cleanup)

  it('Esc com nome digitado + "Continuar editando" reabre a janela com o nome (kenji-r12-001)', () => {
    const aoFechar = montar()
    fireEvent.change(screen.getByPlaceholderText('Nome do motoboy'), { target: { value: 'Thiago' } })
    const janela = screen.getByRole('dialog', { name: 'Novo motoboy', hidden: true }) as HTMLDialogElement
    // O navegador fecha o <dialog> nativo no Esc; o jsdom não faz isso sozinho.
    fireEvent(janela, new Event('cancel', { cancelable: true }))
    janela.removeAttribute('open')
    fireEvent(janela, new Event('close'))
    expect(screen.getByText('Descartar o que você digitou?')).toBeTruthy()
    expect(janela.open).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(janela.open).toBe(true)
    expect((screen.getByPlaceholderText('Nome do motoboy') as HTMLInputElement).value).toBe('Thiago')
    expect(aoFechar).not.toHaveBeenCalled()
  })

  it('Descartar fecha tudo e o botão reabre o formulário vazio, no Novo e no Editar (kenji-r13-001)', () => {
    function Pai({ editar }: { editar: React.ComponentProps<typeof MotoboyDialog>['editar'] }) {
      const [aberto, setAberto] = useState(false)
      return (
        <MemoryRouter>
          <ToastProvider>
            <button onClick={() => setAberto(true)}>Abrir</button>
            <MotoboyDialog aberto={aberto} aoFechar={() => setAberto(false)} lojas={[{ id: L1, nome: 'Marmitaria' }]} editar={aberto ? editar : null} />
          </ToastProvider>
        </MemoryRouter>
      )
    }
    const ciclo = (titulo: string) => {
      fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
      const janela = screen.getByRole('dialog', { name: titulo }) as HTMLDialogElement
      expect(janela.open).toBe(true)
      fireEvent.change(screen.getByPlaceholderText('Nome do motoboy'), { target: { value: 'Thiago' } })
      fireEvent(janela, new Event('cancel', { cancelable: true }))
      janela.removeAttribute('open')
      fireEvent(janela, new Event('close'))
      const confirmar = screen.getByRole('dialog', { name: 'Descartar o que você digitou?' }) as HTMLDialogElement
      fireEvent.click(screen.getByRole('button', { name: 'Descartar' }))
      // O navegador dispara o close da confirmação ao fechá-la; o jsdom não.
      fireEvent(confirmar, new Event('close'))
      expect(janela.open).toBe(false)
      expect(confirmar.open).toBe(false)
      expect(screen.queryByPlaceholderText('Nome do motoboy')).toBeNull()
    }
    const { unmount } = render(<Pai editar={null} />)
    ciclo('Novo motoboy')
    // O botão reabre o formulário vazio.
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    expect((screen.getByPlaceholderText('Nome do motoboy') as HTMLInputElement).value).toBe('')
    unmount()
    detalhe = { isPending: false, isError: false, refetch: vi.fn(), data: { id: P1, nome: 'Carlos', telefone_mascarado: null, entrega: { veiculo: 'moto', placa: '' } } }
    render(<Pai editar={{ pessoaId: P1, lojaId: L1, lojaNome: 'Marmitaria' }} />)
    ciclo('Editar motoboy (Marmitaria)')
  })

  it('nome em branco: pede o nome e não salva', () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(screen.getByRole('alert').textContent).toBe('Informe o nome do motoboy.')
    expect(mutar).not.toHaveBeenCalled()
  })

  it('com uma loja, não mostra o campo Loja e cadastra com veículo e placa', () => {
    montar()
    expect(screen.queryByRole('combobox', { name: 'Loja' })).toBeNull()
    fireEvent.change(screen.getByPlaceholderText('Nome do motoboy'), { target: { value: '  Diego ' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Veículo' }), { target: { value: 'bicicleta' } })
    fireEvent.change(screen.getByPlaceholderText('ABC1D23'), { target: { value: 'XYZ1A23' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(mutar).toHaveBeenCalledTimes(1)
    expect(mutar.mock.calls[0]![0]).toMatchObject({
      lojaId: L1, pessoaId: null, nome: 'Diego', veiculo: 'bicicleta', placa: 'XYZ1A23', atual: null,
    })
    expect(screen.getByRole('link', { name: 'Pessoas' }).getAttribute('href')).toBe('/pessoas')
  })

  it('sucesso fecha a janela; erro da api aparece no formulário', async () => {
    const aoFechar = montar()
    fireEvent.change(screen.getByPlaceholderText('Nome do motoboy'), { target: { value: 'Diego' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    const opcoes = mutar.mock.calls[0]![1] as { onSuccess: () => void; onError: (e: Error) => void }
    opcoes.onError(new ApiError('conflito', 'Esse motoboy já existe.', 409))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Esse motoboy já existe.'))
    opcoes.onSuccess()
    expect(aoFechar).toHaveBeenCalled()
  })

  it('edição: título com a loja, telefone atual mascarado, sem campo Loja, salva na pessoa da loja', () => {
    detalhe = {
      isPending: false, isError: false, refetch: vi.fn(),
      data: { id: P1, nome: 'Rafa', telefone_mascarado: '(11) *****-0003', entrega: { veiculo: 'moto', placa: null } },
    }
    montar({
      lojas: [{ id: L1, nome: 'Kenji Sushi Bar' }, { id: L2, nome: 'Vó Lurdes' }],
      editar: { pessoaId: P1, lojaId: L2, lojaNome: 'Vó Lurdes' },
    })
    expect(screen.getByText('Editar motoboy (Vó Lurdes)')).toBeTruthy()
    expect(screen.getByText('(11) *****-0003')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Mostrar número/ })).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Loja' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(mutar.mock.calls[0]![0]).toMatchObject({ lojaId: L2, pessoaId: P1, nome: 'Rafa' })
  })

  it('edição enquanto carrega mostra o esqueleto; com erro, oferece tentar de novo', () => {
    detalhe = { isPending: true, isError: false, refetch: vi.fn() }
    montar({ editar: { pessoaId: P1, lojaId: L1, lojaNome: 'Marmitaria' } })
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    cleanup()
    detalhe = { isPending: false, isError: true, refetch: vi.fn() }
    montar({ editar: { pessoaId: P1, lojaId: L1, lojaNome: 'Marmitaria' } })
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    expect(screen.getByRole('button', { name: /tentar de novo/i })).toBeTruthy()
  })
})
