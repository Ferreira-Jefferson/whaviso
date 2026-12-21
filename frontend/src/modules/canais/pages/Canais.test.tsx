// Canais (kenji-r3-008 e 007): o aviso do topo diz a verdade sobre o estado da integração (sem
// prometer que a credencial já fica guardada) e a gerente não vê "Conectar" (só o dono conecta).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
  useLojaAtiva: () => ({ id: 'loja-1', nome: 'Loja Centro' }),
  useTituloComLoja: (base: string) => `${base} · Loja Centro`,
}))

import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import Canais from './Canais'

function stubApi(permissoes: string[], conectar503 = false) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(JSON.stringify({ por_loja: { 'loja-1': permissoes } }), { status: 200 })
      }
      if (init?.method === 'PUT' && conectar503) {
        return new Response(
          JSON.stringify({ error: { code: 'configuracao_ausente', message: 'Este recurso ainda não foi ativado.' } }),
          { status: 503 },
        )
      }
      if (url.endsWith('/v1/canais/pedidos')) return new Response(JSON.stringify({ pedidos: [] }), { status: 200 })
      if (url.endsWith('/v1/canais')) return new Response(JSON.stringify({ canais: [] }), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
}

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>
        <Canais />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Canais: aviso honesto e conectar só para o dono', () => {
  beforeEach(() => {
    localStorage.clear()
    // jsdom não implementa <dialog>.showModal.
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open')
    }
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o aviso não promete guardar a credencial e manda falar com o suporte', async () => {
    stubApi(['canais:ver', 'canais:gerir', 'canais:configurar'])
    renderizar()
    await screen.findAllByRole('button', { name: /^Conectar$/ })
    expect(screen.queryByText(/Você já pode guardar a credencial/)).toBeNull()
    expect(screen.getByText(/só funciona depois que o Whaviso a libera/)).toBeTruthy()
    expect(screen.getByText(/fale com o suporte do Whaviso/)).toBeTruthy()
  })

  it('gerente não vê Conectar e lê que só o dono conecta', async () => {
    stubApi(['canais:ver', 'canais:gerir'])
    renderizar()
    await screen.findByText(/Só o dono da conta conecta ou troca a credencial/)
    expect(screen.queryByRole('button', { name: /Conectar/ })).toBeNull()
  })

  it('503 ao conectar mostra que o canal não foi liberado e que nada foi guardado', async () => {
    stubApi(['canais:ver', 'canais:gerir', 'canais:configurar'], true)
    renderizar()
    const botoes = await screen.findAllByRole('button', { name: /^Conectar$/ })
    fireEvent.click(botoes[0]!)
    await screen.findByText(/Credencial de acesso/)
    const credencial = document.querySelector('input[type="password"]') as HTMLInputElement
    fireEvent.change(credencial, { target: { value: 'token-falso-1234567890' } })
    fireEvent.click(screen.getAllByRole('button', { name: /^Conectar$/ }).at(-1)!)
    await screen.findByText(/ainda não foi liberado para a sua conta, então nada foi guardado/)
  })

  it('o diálogo de conectar diz em qual loja o canal vai ficar (kenji-r5)', async () => {
    stubApi(['canais:ver', 'canais:gerir', 'canais:configurar'])
    renderizar()
    const botoes = await screen.findAllByRole('button', { name: /^Conectar$/ })
    fireEvent.click(botoes[0]!)
    await screen.findByText(/Credencial de acesso/)
    expect(screen.getByText(/Este canal vai ficar na loja/)).toBeTruthy()
    expect(screen.getByText('Loja Centro')).toBeTruthy()
  })

  it('o título diz a loja ativa (kenji-r10-p3-02)', async () => {
    stubApi(['canais:ver'])
    renderizar()
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Canais de pedidos · Loja Centro')
  })
})
