// O menu e o aviso de primeiros passos seguem o papel: Minha fatura é do dono. A faixa "Falta pouco
// para abrir a sua loja" leva ao próximo passo que o cargo faz e some quando o cargo não faz nenhum.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router'

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn(async () => undefined) }))
vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut,
}))

import { AuthProvider } from '@/shared/auth'
import { RealtimeProvider } from '@/shared/realtime'
import { TenantProvider } from '@/shared/tenant'
import { AppShell } from './layouts/AppShell'
import { criarQueryClient } from './query_client'

const L1 = '11111111-1111-4111-8111-111111111111'
const ETAPA_HORARIO = { chave: 'horario', concluida: false, opcional: false, concluida_em: null }
const ETAPA_NUMERO = { chave: 'numero', concluida: false, opcional: false, concluida_em: null }
const ONBOARDING = {
  loja_id: L1,
  etapas: [ETAPA_HORARIO],
  concluidas: 0,
  total: 5,
  percentual: 0,
  completo: false,
  iniciado_em: '2026-01-01T00:00:00.000Z',
  primeiro_pedido_em: null,
  tempo_ate_primeiro_pedido_min: null,
}

/** O jsdom não implementa <dialog>: abre e fecha pelo atributo e dispara o `close` como o navegador. */
function simularDialog() {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

function montar(
  papel: 'dono' | 'gerente',
  rota = 'pedidos',
  grade: string[] = ['pedidos:ver', 'loja:gerir', 'lojas:gerir', 'pessoas:gerir'],
  etapas: unknown[] = ONBOARDING.etapas,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) {
        return new Response(JSON.stringify([{ id: L1, nome: 'Kenji Sushi Bar', logo_url: null, cores: null, papel }]), { status: 200 })
      }
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(
          JSON.stringify({ por_loja: { [L1]: grade } }),
          { status: 200 },
        )
      }
      if (url.endsWith('/v1/onboarding')) return new Response(JSON.stringify({ ...ONBOARDING, etapas }), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
  const router = createMemoryRouter(
    [{ element: <AppShell />, children: [{ path: rota, element: <p>Tela</p> }] }],
    { initialEntries: [`/${rota}`] },
  )
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <RealtimeProvider urlBase="http://api.test">
            <RouterProvider router={router} />
          </RealtimeProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('menu e avisos por papel', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    // Seções do menu abertas, para conferir todos os itens.
    localStorage.setItem('whaviso:nav-grupos', JSON.stringify({ financeiro: true, config: true }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('dono vê Minha fatura e o aviso de primeiros passos', async () => {
    montar('dono')
    expect(await screen.findByText(/Falta pouco para abrir a sua loja/, {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.getAllByText('Minha fatura').length).toBeGreaterThan(0)
    // O botão leva à aba certa do próximo passo (tema 22), não a uma lista.
    expect(screen.getByRole('link', { name: /Definir horário/ }).getAttribute('href')).toBe('/lojas?editar=horarios')
    expect(screen.getByText(/Falta pouco para abrir a sua loja/).className).toContain('hidden')
  })

  it('gerente não vê Minha fatura e não vê a faixa quando o único passo que falta é do dono', async () => {
    montar('gerente', 'pedidos', undefined, [ETAPA_NUMERO])
    await screen.findByText('Kenji Sushi Bar')
    await waitFor(() => expect(screen.getAllByText('Acessos').length).toBeGreaterThan(0))
    expect(screen.queryByText('Minha fatura')).toBeNull()
    expect(screen.queryByText(/Falta pouco para abrir a sua loja/)).toBeNull()
  })

  it('gerente que pode editar a loja vê a faixa com o passo dela, nunca o passo do dono', async () => {
    montar('gerente', 'pedidos', undefined, [ETAPA_NUMERO, ETAPA_HORARIO])
    expect(await screen.findByText(/Falta pouco para abrir a sua loja/, {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Definir horário/ })).toBeTruthy()
    expect(screen.queryByText(/Conectar número/)).toBeNull()
  })

  it('cargo sem permissão de editar a loja não consulta nem vê a faixa', async () => {
    montar('gerente', 'pedidos', ['pedidos:ver'])
    await screen.findByText('Kenji Sushi Bar')
    expect(screen.queryByText(/Falta pouco para abrir a sua loja/)).toBeNull()
  })

  it('gerente com contas_pagar:ver e pagamentos:ver vê o grupo Financeiro só com as telas que abre (kenji-r17-001)', async () => {
    montar('gerente', 'pedidos', ['pedidos:ver', 'pagamentos:ver', 'contas_pagar:ver'])
    await screen.findByText('Kenji Sushi Bar')
    await waitFor(() => expect(screen.getAllByText('Contas a pagar').length).toBeGreaterThan(0))
    expect(screen.getAllByText('Financeiro').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Acerto do motoboy').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Pagamentos').length).toBeGreaterThan(0)
    expect(screen.queryByText('Notas fiscais')).toBeNull()
    expect(screen.queryByText('Minha fatura')).toBeNull()
  })

  it('menu Mais do celular: o tema da tela atual não abre sozinho e o toque abre e fecha (cida-r5)', async () => {
    simularDialog()
    montar('dono', 'equipe')
    await screen.findByText('Kenji Sushi Bar')
    fireEvent.click(await screen.findByRole('button', { name: /^Mais$/ }))
    const folha = await screen.findByRole('dialog', { name: 'Mais áreas' })
    const tema = () => folha.querySelector('nav[aria-label="Configuração"] button') as HTMLButtonElement
    expect(tema().getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(tema())
    expect(tema().getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(tema())
    expect(tema().getAttribute('aria-expanded')).toBe('false')
  })

  it('celular: Mais > Sair abre a confirmação e Sair desloga (cida-r1-p3-sair)', async () => {
    simularDialog()
    montar('dono', 'equipe')
    await screen.findByText('Kenji Sushi Bar')
    fireEvent.click(await screen.findByRole('button', { name: /^Mais$/ }))
    const folha = await screen.findByRole('dialog', { name: 'Mais áreas' })
    fireEvent.click(within(folha).getByRole('button', { name: 'Sair' }))
    const aviso = await screen.findByText('Sair da conta?')
    expect(aviso.isConnected).toBe(true)
    const confirmar = within(aviso.closest('dialog') as HTMLElement).getByRole('button', { name: 'Sair' })
    fireEvent.click(confirmar)
    await waitFor(() => expect(signOut).toHaveBeenCalled())
  })
})
