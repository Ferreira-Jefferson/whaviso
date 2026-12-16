// FichaTecnicaEditor: linha nova começa em "Escolha o insumo" (kenji-r7v-10). Antes o select
// nativo mostrava o 1º insumo como escolhido, mas o valor estava vazio e o salvar recusava.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InsumoDto } from '@/shared/contracts/_generated/estoque_insumos'
import { ToastProvider } from '@/shared/ui'
import { FichaTecnicaEditor } from './FichaTecnicaEditor'

// Objetos estáveis: o editor semeia as linhas num useEffect sobre `ficha.data`; um objeto novo a cada render faria laço.
const { definir, itens, fichas, fichaVazia } = vi.hoisted(() => ({
  definir: vi.fn(async () => ({})),
  itens: { isPending: false, isError: false, isSuccess: true, data: [{ id: 'i1', nome: 'Marmita', categoria: 'Pratos' }] },
  fichas: {
    com: {
      isPending: false,
      isError: false,
      isSuccess: true,
      data: { item_id: 'i1', linhas: [], preco_centavos: 2000, custo_total_centavos: 0, insumos_sem_custo: 0, margem_centavos: null, margem_percentual: null, tamanhos: [] },
    },
  },
  fichaVazia: { isPending: false, isError: false, isSuccess: false, data: undefined },
}))
vi.mock('../api', () => ({
  useItensCardapio: () => itens,
  useFichaTecnica: (id: string | null) => (id ? fichas.com : fichaVazia),
  useDefinirFichaTecnica: () => ({ mutateAsync: definir, isPending: false }),
}))

const insumos = [{ id: 'in1', nome: 'Arroz', unidade: 'un', ativo: true }] as unknown as InsumoDto[]

afterEach(cleanup)

describe('FichaTecnicaEditor', () => {
  it('linha nova começa vazia e só salva depois de escolher o insumo', async () => {
    render(
      <ToastProvider>
        <FichaTecnicaEditor insumos={insumos} />
      </ToastProvider>,
    )
    fireEvent.change(screen.getByLabelText('Item do cardápio'), { target: { value: 'i1' } })
    fireEvent.click(screen.getByRole('button', { name: /adicionar insumo/i }))
    const select = screen.getByLabelText('Insumo da ficha') as HTMLSelectElement
    expect(select.value).toBe('')
    expect(select.options[select.selectedIndex]!.text).toBe('Escolha o insumo')
    fireEvent.change(screen.getByLabelText(/^Quantidade/), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar ficha/i }))
    await waitFor(() => expect(screen.getByText(/Escolha o insumo em todas as linhas/)).toBeTruthy())
    expect(definir).not.toHaveBeenCalled()
    fireEvent.change(select, { target: { value: 'in1' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar ficha/i }))
    await waitFor(() => expect(definir).toHaveBeenCalled())
  })
})
