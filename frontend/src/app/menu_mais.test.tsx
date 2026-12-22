// A folha "Mais" do celular é um <dialog> nativo aberto como modal: é o navegador que prende o foco,
// fecha no Esc e devolve o foco ao botão. O jsdom não faz isso; aqui se confere o que é nosso: abrir
// como modal e deixar o estado seguir todo fechamento (Esc, fundo, botão e troca de tela). Tab, Esc e
// retorno do foco são conferidos no navegador.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// MemoryRouter (sem data router): o jsdom não combina o AbortSignal com o Request do router de dados.
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { RealtimeProvider } from '@/shared/realtime'
import { TenantProvider } from '@/shared/tenant'
import { AppShell } from './layouts/AppShell'
import { criarQueryClient } from './query_client'

const L1 = '11111111-1111-4111-8111-111111111111'
const abrirModal = vi.fn(function (this: HTMLDialogElement) {
  this.setAttribute('open', '')
})

beforeEach(() => {
  localStorage.clear()
  abrirModal.mockClear()
  HTMLDialogElement.prototype.showModal = abrirModal
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify([{ id: L1, nome: 'Loja Um', logo_url: null, cores: null, papel: 'dono' }]), { status: 200 })
      if (url.includes('/v1/acessos/minhas')) return new Response(JSON.stringify({ por_loja: { [L1]: ['pedidos:ver', 'loja:gerir', 'pessoas:gerir'] } }), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Tela() {
  return <p data-testid="caminho">{useLocation().pathname}</p>
}

async function abrirMais() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <RealtimeProvider urlBase="http://api.test">
            <MemoryRouter initialEntries={['/pedidos']}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="*" element={<Tela />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
  await screen.findByText('Loja Um')
  const botao = screen.getByRole('button', { name: /^Mais$/ })
  fireEvent.click(botao)
  const folha = await screen.findByRole('dialog', { name: 'Mais áreas' })
  return { botao, folha: folha as HTMLDialogElement }
}

const fechada = async (botao: HTMLElement, folha: HTMLDialogElement) => {
  await waitFor(() => expect(botao.getAttribute('aria-expanded')).toBe('false'))
  expect(folha.open).toBe(false)
}

describe('menu Mais do celular', () => {
  it('abre como janela modal nativa, sem role nem tratamento de Esc próprios', async () => {
    const { botao, folha } = await abrirMais()
    expect(abrirModal).toHaveBeenCalledTimes(1)
    expect(folha.tagName).toBe('DIALOG')
    expect(folha.hasAttribute('role')).toBe(false)
    expect(botao.getAttribute('aria-expanded')).toBe('true')
  })

  it('o fechamento do navegador (Esc ou voltar) atualiza o botão e dá para abrir de novo', async () => {
    const { botao, folha } = await abrirMais()
    folha.close()
    await fechada(botao, folha)
    fireEvent.click(botao)
    await waitFor(() => expect(folha.open).toBe(true))
  })

  it('fecha no botão Fechar e no toque no fundo', async () => {
    const { botao, folha } = await abrirMais()
    fireEvent.click(within(folha).getByRole('button', { name: 'Fechar menu' }))
    await fechada(botao, folha)
    fireEvent.click(botao)
    fireEvent.click(folha)
    await fechada(botao, folha)
  })

  it('escolher uma tela fecha a folha', async () => {
    const { botao, folha } = await abrirMais()
    const tema = folha.querySelector('nav button') as HTMLButtonElement
    fireEvent.click(tema)
    expect(botao.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(folha.querySelector('nav a') as HTMLAnchorElement)
    await fechada(botao, folha)
    expect(screen.getByTestId('caminho').textContent).not.toBe('/pedidos')
  })
})
