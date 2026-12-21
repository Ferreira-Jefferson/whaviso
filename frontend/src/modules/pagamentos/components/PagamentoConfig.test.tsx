// Recebimento é do dono (marcos-r10-p3-gerente-recebimento): a gerente vê a configuração, com os
// controles desabilitados e o aviso. O servidor continua sendo a autoridade (403).
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))
vi.mock('@/shared/tenant/context', () => ({ useTenant: () => ({ lojaAtiva: { id: 'loja-1' } }) }))
vi.mock('@/shared/tenant', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/tenant')>()),
  useTenant: () => ({ lojaAtiva: { id: 'loja-1' } }),
  useLojaAtiva: () => ({ id: 'loja-1', nome: 'Loja 1' }),
}))

import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { PagamentoConfig } from './PagamentoConfig'

const CONFIG = { pix_modo: 'chave_propria', encargo_modo: 'absorve', cartao_habilitado: false, atualizado_em: null }

function stubApi(permissoes: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(JSON.stringify({ por_loja: { 'loja-1': permissoes } }), { status: 200 })
      }
      if (url.includes('/v1/pagamentos/config')) return new Response(JSON.stringify(CONFIG), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
}

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>
        <PagamentoConfig />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Recebimento: mudar é do dono', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('a gerente vê o aviso, os controles desabilitados e nenhum botão de salvar', async () => {
    stubApi(['pagamentos:ver', 'pagamentos:gerir'])
    renderizar()
    expect(await screen.findByText(/Só o dono muda a configuração de recebimento/)).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Pelo Whaviso' }).matches(':disabled')).toBe(true)
    expect(screen.getByRole('switch', { name: 'Aceitar cartão' }).matches(':disabled')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Salvar configuração' })).toBeNull()
  })

  it('o dono não vê o aviso e tem os controles ativos', async () => {
    stubApi(['pagamentos:ver', 'pagamentos:gerir', 'pagamentos:configurar'])
    renderizar()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar configuração' })).toBeTruthy())
    expect(screen.queryByText(/Só o dono muda a configuração de recebimento/)).toBeNull()
    expect(screen.getByRole('radio', { name: 'Pelo Whaviso' }).matches(':disabled')).toBe(false)
  })
})
