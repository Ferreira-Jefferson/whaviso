// patricia-r14-001: o api_client proíbe `loja_id` no corpo; o formulário mandava `loja_id: null`
// e o cadastro falhava na tela, mesmo com a api aceitando o mesmo corpo.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { ToastProvider } from '@/shared/ui'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { criarQueryClient } from '@/app/query_client'
import Templates from './Templates'

const NOVO = {
  id: '11111111-1111-4111-8111-111111111111',
  loja_id: null,
  loja_nome: null,
  chave: 'camp.form_quatro',
  nome_meta: 'form_quatro',
  idioma: 'pt_BR',
  texto: 'Ola tudo bem',
  variaveis: [],
  status_meta: 'aprovado',
  ativo: true,
  criado_em: '2026-12-20T10:00:00.000Z',
}

describe('Templates: cadastro pela tela', () => {
  let f: ReturnType<typeof vi.fn>
  beforeEach(() => {
    f = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? new Response(JSON.stringify(NOVO), { status: 201 })
        : new Response(JSON.stringify({ itens: [] }), { status: 200 }),
    )
    vi.stubGlobal('fetch', f)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('envia o corpo sem loja_id e mostra o aviso de sucesso', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <MemoryRouter>
          <ToastProvider><Templates /></ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const [chave, nomeMeta, nomeLegivel, , texto] = screen.getAllByRole('textbox') as HTMLInputElement[]
    fireEvent.change(chave!, { target: { value: 'camp.form_quatro' } })
    fireEvent.change(nomeMeta!, { target: { value: 'form_quatro' } })
    fireEvent.change(nomeLegivel!, { target: { value: 'Formulário quatro' } })
    fireEvent.change(texto!, { target: { value: 'Ola tudo bem' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar template' }))
    await waitFor(() => expect(f.mock.calls.some((c) => (c[1] as RequestInit | undefined)?.method === 'POST')).toBe(true))
    const post = f.mock.calls.find((c) => (c[1] as RequestInit | undefined)?.method === 'POST')!
    const corpo = JSON.parse((post[1] as RequestInit).body as string) as Record<string, unknown>
    expect(corpo).not.toHaveProperty('loja_id')
    expect(corpo).toMatchObject({ chave: 'camp.form_quatro', nome_meta: 'form_quatro', texto: 'Ola tudo bem' })
    expect(screen.queryByText(/Não deu para cadastrar/)).toBeNull()
  })
})
