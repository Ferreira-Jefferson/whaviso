// A chave da IA é do dono (kenji-r5-002): a gerente vê só o estado e o aviso, sem o formulário.
// O servidor continua sendo a autoridade (403); a tela não oferece o que a api nega.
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
import ConfiguracoesLlm from './ConfiguracoesLlm'

const CREDENCIAL = {
  configurada: true,
  ativo: true,
  provedor: 'openrouter',
  ultimos4: '1234',
  modelo_preferido: null,
  validada_em: '2026-12-01T12:00:00.000Z',
  criado_em: '2026-12-01T12:00:00.000Z',
  atualizado_em: '2026-12-01T12:00:00.000Z',
}

function stubApi(permissoes: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(JSON.stringify({ por_loja: { 'loja-1': permissoes } }), { status: 200 })
      }
      if (url.includes('/v1/llm/credencial')) return new Response(JSON.stringify(CREDENCIAL), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
}

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>
        <ConfiguracoesLlm />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Atendente: a chave da IA é do dono', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('gerente vê o estado e o aviso, sem formulário, botões nem chave de ligar', async () => {
    stubApi(['ia:ver'])
    renderizar()
    await waitFor(() => expect(screen.getByText('Só o dono troca a senha de acesso')).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Trocar senha/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Testar senha/ })).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
    expect(screen.queryByRole('button', { name: /Salvar modelo/ })).toBeNull()
  })

  it('dono vê o formulário, sem o aviso', async () => {
    stubApi(['ia:ver', 'ia:configurar'])
    renderizar()
    await screen.findByText('Trocar a senha de acesso')
    expect(screen.getByRole('button', { name: /Trocar senha/ })).toBeTruthy()
    expect(screen.getByRole('switch')).toBeTruthy()
    expect(screen.queryByText('Só o dono troca a senha de acesso')).toBeNull()
  })

  it('a tela fala em linguagem de dono: sem "chave do provedor" nem explicação de OpenRouter (patricia-r2-p3-03)', async () => {
    stubApi(['ia:ver', 'ia:configurar'])
    const { container } = render(
      <QueryClientProvider client={criarQueryClient()}>
        <ToastProvider>
          <ConfiguracoesLlm />
        </ToastProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('Trocar a senha de acesso')
    // O nome do serviço só aparece dentro da lista de escolha (o dono precisa saber onde criou a conta).
    container.querySelectorAll('select, option, [role="listbox"], [role="option"]').forEach((el) => el.remove())
    const texto = container.textContent ?? ''
    expect(texto).not.toMatch(/chave do provedor/i)
    // Só o cartão da credencial diz qual serviço está ligado; texto de ajuda não explica o nome.
    expect(texto.match(/openrouter/gi)?.length ?? 0).toBeLessThanOrEqual(1)
    expect(texto).not.toMatch(/provedor/i)
  })

  it('a tela do dono não mostra nome de fornecedor de IA nem a palavra "chave"', async () => {
    stubApi(['ia:ver', 'ia:configurar'])
    const { container } = render(
      <QueryClientProvider client={criarQueryClient()}>
        <ToastProvider>
          <ConfiguracoesLlm />
        </ToastProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('Trocar a senha de acesso')
    const texto = (container.textContent ?? '') + ' ' + container.innerHTML.replace(/<[^>]+>/g, ' ')
    expect(texto).not.toMatch(/openrouter|anthropic|openai|chave/i)
    expect(screen.queryByRole('combobox', { name: /Serviço de IA/ })).toBeNull()
  })
})
