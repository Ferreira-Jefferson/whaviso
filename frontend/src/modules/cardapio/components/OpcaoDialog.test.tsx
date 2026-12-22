// patricia-r1-p3-07: o preço da opção diz, em palavras, que soma ao preço do item.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { GrupoSaida, OpcaoSaida } from '@/shared/contracts/_generated/cardapio'
import { ToastProvider } from '@/shared/ui'
import { OpcaoDialog as OpcaoDialogBase } from './OpcaoDialog'

const OpcaoDialog = (props: Parameters<typeof OpcaoDialogBase>[0]) => (
  <ToastProvider>
    <OpcaoDialogBase {...props} />
  </ToastProvider>
)

const mover = vi.fn(async () => ({}))
const atualizar = vi.fn(async () => ({}))
vi.mock('../api', () => ({
  useMoverOpcao: () => ({ mutateAsync: mover, isPending: false }),
  useCriarOpcao: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAtualizarOpcao: () => ({ mutateAsync: atualizar, isPending: false }),
}))

const grupo = (id: string, nome: string, tipo = 'customizado') => ({ id, nome, tipo, ativo: true, opcoes: [] }) as unknown as GrupoSaida
const GRUPOS = [grupo('g1', 'Mistura do dia'), grupo('g2', 'Adicionais'), grupo('g3', 'Tamanho', 'tamanho')]
const OVO = { id: 'o1', grupo_id: 'g1', nome: 'Ovo frito', preco_centavos: 300, padrao: false, ativo: true } as unknown as OpcaoSaida

describe('OpcaoDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
    // jsdom devolve retângulos zerados e o tooltip entra em laço ao se ajustar: dá uma posição fixa.
    Element.prototype.getBoundingClientRect = () =>
      ({ left: 100, right: 200, top: 300, bottom: 320, width: 100, height: 20, x: 100, y: 300, toJSON: () => ({}) }) as DOMRect
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1024 })
  })
  afterEach(cleanup)

  it('a dica do preço explica que soma ao preço do item, com exemplo', () => {
    render(<OpcaoDialog aberto opcao={null} grupoId="g1" onFechar={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sobre: Preço' }))
    const dica = screen.getByRole('tooltip').textContent ?? ''
    expect(dica).toMatch(/soma ao preço do item/)
    expect(dica).toMatch(/R\$ 20,00.*R\$ 5,00.*R\$ 25,00/)
  })

  it('a dica do nome diz que a opção não aparece sozinha e que não se cadastra de novo como item (cida-r10-p3-adicional-duplicado)', () => {
    render(<OpcaoDialog aberto opcao={null} grupoId="g1" onFechar={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sobre: Nome' }))
    const dica = screen.getByRole('tooltip').textContent ?? ''
    expect(dica).toMatch(/Não cadastre o mesmo adicional de novo como item/)
  })

  it('o título diz em que grupo a opção entra (cida-r11-001)', () => {
    render(<OpcaoDialog aberto opcao={null} grupoId="g1" grupos={GRUPOS} onFechar={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Nova opção em Mistura do dia' })).toBeTruthy()
  })

  it('ao editar, troca de grupo pelo seletor e chama mover (sem grupo de tamanho na lista)', async () => {
    mover.mockClear()
    atualizar.mockClear()
    render(<OpcaoDialog aberto opcao={OVO} grupoId="g1" grupos={GRUPOS} onFechar={() => {}} />)
    const sel = screen.getByRole('combobox', { name: 'Grupo' }) as HTMLSelectElement
    expect([...sel.options].map((o) => o.textContent)).toEqual(['Mistura do dia', 'Adicionais'])
    fireEvent.change(sel, { target: { value: 'g2' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(mover).toHaveBeenCalledWith({ id: 'o1', grupoId: 'g2' }))
  })

  it('trocar o grupo ao salvar avisa o grupo novo; sem trocar, não avisa (cida-r13-001)', async () => {
    mover.mockClear()
    const { unmount } = render(<OpcaoDialog aberto opcao={OVO} grupoId="g1" grupos={GRUPOS} onFechar={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(atualizar).toHaveBeenCalled())
    expect(screen.queryByText(/agora está no grupo/)).toBeNull()
    unmount()
    render(<OpcaoDialog aberto opcao={OVO} grupoId="g1" grupos={GRUPOS} onFechar={() => {}} />)
    fireEvent.change(screen.getByRole('combobox', { name: 'Grupo' }), { target: { value: 'g2' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }))
    expect(await screen.findByText('Ovo frito agora está no grupo Adicionais.')).toBeTruthy()
  })
})
