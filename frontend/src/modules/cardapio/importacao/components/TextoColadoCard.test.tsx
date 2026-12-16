// patricia-r2-p3-02: importar por texto avisa quantos itens entraram e fecha o modal (aoConcluir).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../api', () => ({ useCardapio: () => ({ data: { categorias: [] } }) }))
vi.mock('../aplicarLote', async (original) => ({
  ...(await original<typeof import('../aplicarLote')>()),
  aplicarLote: vi.fn(async () => undefined),
}))

import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { TextoColadoCard } from './TextoColadoCard'

afterEach(cleanup)

describe('TextoColadoCard', () => {
  it('depois de importar, mostra "N itens adicionados", limpa o texto e chama aoConcluir', async () => {
    const concluir = vi.fn()
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <ToastProvider>
          <TextoColadoCard aoConcluir={concluir} />
        </ToastProvider>
      </QueryClientProvider>,
    )
    const caixa = screen.getByLabelText('Lista de itens do cardápio') as HTMLTextAreaElement
    fireEvent.change(caixa, { target: { value: 'X-Burger; 25,90; Lanches\nPudim; 9,50; Sobremesas' } })
    fireEvent.click(screen.getByRole('button', { name: /Adicionar ao cardápio/ }))
    await waitFor(() => expect(screen.getByText('2 itens adicionados ao cardápio.')).toBeTruthy())
    expect(concluir).toHaveBeenCalledTimes(1)
    expect(caixa.value).toBe('')
  })
})
