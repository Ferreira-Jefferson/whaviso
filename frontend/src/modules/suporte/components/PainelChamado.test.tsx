// "Permitir acesso por 1 dia" no chamado (loja): aparece só com pedido pendente da equipe e concede
// 24 horas ligadas ao chamado. Sem pedido, não aparece.
// Chamado resolvido no meio da digitação: o rascunho da resposta fica guardado.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
import { PainelChamado } from './PainelChamado'

const CHAMADO = '11111111-1111-4111-8111-111111111111'
const LOJA = '22222222-2222-4222-8222-222222222222'
const AGORA = '2026-12-21T12:00:00.000Z'

function stubApi(pedido: string | null) {
  const posts: { url: string; corpo: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.includes('/suporte/acessos')) {
        posts.push({ url, corpo: JSON.parse(String(init.body)) })
        return new Response(
          JSON.stringify({
            id: '33333333-3333-4333-8333-333333333333', loja_id: LOJA, chamado_id: CHAMADO,
            concedido_por: '44444444-4444-4444-8444-444444444444', motivo: null, criado_em: AGORA,
            expira_em: '2026-12-22T12:00:00.000Z', revogado_em: null, revogado_por: null, ativo: true,
          }),
          { status: 201 },
        )
      }
      if (url.includes(`/suporte/chamados/${CHAMADO}`)) {
        return new Response(
          JSON.stringify({
            chamado: { id: CHAMADO, loja_id: LOJA, assunto: 'Ajuda', status: 'respondido', criado_em: AGORA, atualizado_em: AGORA },
            mensagens: [],
            acesso_pedido_em: pedido,
          }),
          { status: 200 },
        )
      }
      return new Response('{}', { status: 404 })
    }),
  )
  return posts
}

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>
        <PainelChamado chamadoId={CHAMADO} aoVoltar={() => undefined} />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Loja: permitir acesso no chamado', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('com pedido da equipe, o botão concede 1 dia ligado ao chamado', async () => {
    const posts = stubApi(AGORA)
    renderizar()
    fireEvent.click(await screen.findByRole('button', { name: 'Permitir acesso por 1 dia' }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]?.corpo).toEqual({ duracao_horas: 24, chamado_id: CHAMADO })
  })

  it('sem pedido da equipe, não oferece o botão', async () => {
    stubApi(null)
    renderizar()
    await screen.findByText('Ajuda')
    expect(screen.queryByRole('button', { name: 'Permitir acesso por 1 dia' })).toBeNull()
  })
})

describe('Loja: rascunho da resposta', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o que foi digitado volta se o chamado resolvido reabrir', async () => {
    let status = 'respondido'
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              chamado: { id: CHAMADO, loja_id: LOJA, assunto: 'Ajuda', status, criado_em: AGORA, atualizado_em: AGORA },
              mensagens: [],
              acesso_pedido_em: null,
            }),
            { status: 200 },
          ),
      ),
    )
    const cliente = criarQueryClient()
    render(
      <QueryClientProvider client={cliente}>
        <ToastProvider>
          <PainelChamado chamadoId={CHAMADO} aoVoltar={() => undefined} />
        </ToastProvider>
      </QueryClientProvider>,
    )
    const campo = { name: 'Mensagem para a equipe Whaviso' }
    fireEvent.change(await screen.findByRole('textbox', campo), { target: { value: 'ainda falta um detalhe' } })

    status = 'resolvido'
    await cliente.refetchQueries()
    await screen.findByText(/Este chamado foi resolvido/)
    expect(screen.queryByRole('textbox', campo)).toBeNull()

    // A resposta da equipe tira o chamado de "resolvido".
    status = 'respondido'
    await cliente.refetchQueries()
    expect(await screen.findByRole('textbox', campo)).toHaveProperty('value', 'ainda falta um detalhe')
  })
})
