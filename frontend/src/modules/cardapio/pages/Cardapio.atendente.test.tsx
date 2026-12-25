// O atendente não edita o cardápio, mas desliga o item que acabou: a janela tem de abrir para ele.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'

const salvar = vi.hoisted(() => vi.fn(async () => ({})))
const ITEM = {
  id: 'i1', categoria_id: 'c1', nome: 'Coca', descricao: null, preco_centavos: 700, ativo: true,
  esgotado_hoje: false, disponivel: true, pedivel: true, grupos: [], foto_url: null, ordem: 0,
}
const CATEGORIA = { id: 'c1', nome: 'Bebidas', descricao: null, programacao: null, ativo: true, ordem: 0, grupos: [], disponivel_agora: true, itens: [ITEM] }

vi.mock('@/shared/tenant', async (original) => ({
  ...(await original<typeof import('@/shared/tenant')>()),
  usePodeNaLojaAtiva: (p: string) => p === 'cardapio:disponibilidade',
  useTenant: () => ({ lojaAtiva: { id: 'l1', nome: 'Loja' }, lojas: [{ id: 'l1', nome: 'Loja' }] }),
  useTituloComLoja: (t: string) => t,
}))
vi.mock('@/shared/api_client', async (original) => ({
  ...(await original<typeof import('@/shared/api_client')>()),
  apiClient: {
    get: async (url: string) => (url === '/cardapio' ? { gerado_em: '', categorias: [CATEGORIA] } : { grupos: [] }),
    post: salvar,
  },
}))

import { ToastProvider } from '@/shared/ui'
import Cardapio from './Cardapio'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(cleanup)

it('atendente desliga o item que acabou, sem ver botão de edição', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ToastProvider>
          <Cardapio />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('switch'))
  expect(screen.queryByRole('button', { name: 'Nova categoria' })).toBeNull()
  fireEvent.click(await screen.findByRole('button', { name: 'Acabou hoje' }))
  await vi.waitFor(() => expect(salvar).toHaveBeenCalledWith(expect.stringContaining('i1'), expect.objectContaining({ body: { ativo: true, esgotado_hoje: true } })))
})
