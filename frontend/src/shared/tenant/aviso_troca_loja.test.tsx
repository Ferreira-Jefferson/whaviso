// O aviso "Esta aba agora mostra ..." precisa aparecer no caminho real: o shell fica atrás de uma
// porta de acesso (RequireAcessoApp) que lê as sondas ['elegibilidade'] e ['operador']. Trocar de loja
// zerava essas sondas, a porta mostrava o splash e o seletor remontava sem lembrar a loja anterior
// (kenji-r10-p3-01, tania-r11-001).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { apiClient } from '@/shared/api_client'
import { criarQueryClient } from '@/app/query_client'
import { SeletorLoja, TenantProvider } from '.'
import type { ReactNode } from 'react'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'

function loja(id: string, nome: string) {
  return {
    id, nome, logo_url: null, cores: { primaria: '#b4532a' }, endereco: null, ativo: true, pausada: false,
    pausada_motivo: null, pausada_ate: null, capacidade_por_janela: null, capacidade_janela_minutos: 60,
    papel: 'dono', aberta_agora: true, numeros_whatsapp: { total: 0, conectados: 0 },
    criado_em: '2026-01-01T00:00:00.000Z', atualizado_em: '2026-01-01T00:00:00.000Z',
  }
}

// Mesma forma do RequireAcessoApp: sem a resposta da sonda, mostra um splash e desmonta os filhos.
function PortaDeAcesso({ children }: { children: ReactNode }) {
  const eleg = useQuery({
    queryKey: ['elegibilidade', 'eu'],
    queryFn: async ({ signal }) => (await apiClient.get<{ estado: string }>('/acessos-login/eu', { semLoja: true, signal })).estado,
  })
  if (eleg.isPending) return <p>splash</p>
  return <>{children}</>
}

describe('aviso de troca de loja no caminho real', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o aviso aparece mesmo com a porta de acesso entre o provider e o seletor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).endsWith('/v1/lojas')) return new Response(JSON.stringify([loja(A, 'Kenji Sushi Bar'), loja(B, 'Tempero da Vó Lurdes')]), { status: 200 })
        if (String(url).endsWith('/acessos-login/eu')) {
          await new Promise((r) => setTimeout(r, 60))
          return new Response(JSON.stringify({ estado: 'ativo' }), { status: 200 })
        }
        return new Response('{}', { status: 200 })
      }),
    )
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <PortaDeAcesso>
              <SeletorLoja />
            </PortaDeAcesso>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('Kenji Sushi Bar', undefined, { timeout: 15000 })
    fireEvent.click(screen.getByRole('button', { name: /Kenji Sushi Bar/ }))
    const menu = await screen.findByRole('menu', { name: 'Lojas' })
    fireEvent.click(within(menu).getAllByRole('menuitemradio')[1]!)
    // A porta pode mostrar o splash por um instante; o aviso tem de estar de pé quando o shell volta.
    await waitFor(() => expect(screen.queryByText('splash')).toBeNull(), { timeout: 15000 })
    await screen.findByRole('button', { name: /Tempero da Vó Lurdes/ })
    const aviso = await screen.findByText(/Esta aba agora mostra/, undefined, { timeout: 15000 })
    expect(aviso.textContent).toContain('Tempero da Vó Lurdes')
  })

  it('o aviso aparece mesmo se o seletor remontar logo depois da troca (tania-r11-001)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).endsWith('/v1/lojas')) return new Response(JSON.stringify([loja(A, 'Kenji Sushi Bar'), loja(B, 'Tempero da Vó Lurdes')]), { status: 200 })
        return new Response('{}', { status: 200 })
      }),
    )
    function Casca() {
      const [chave, setChave] = useState(0)
      return (
        <>
          <button type="button" onClick={() => setChave((c) => c + 1)}>remontar</button>
          <SeletorLoja key={chave} />
        </>
      )
    }
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <Casca />
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /Kenji Sushi Bar/ }, { timeout: 15000 }))
    const menu = await screen.findByRole('menu', { name: 'Lojas' })
    fireEvent.click(within(menu).getAllByRole('menuitemradio')[1]!)
    fireEvent.click(screen.getByRole('button', { name: 'remontar' }))
    const aviso = await screen.findByText(/Esta aba agora mostra/, undefined, { timeout: 15000 })
    expect(aviso.textContent).toContain('Tempero da Vó Lurdes')
  })

  it('o aviso continua na tela 12 s depois da troca e some ao clicar em Entendi (kenji-r13-002, tania-r11-001)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).endsWith('/v1/lojas')) return new Response(JSON.stringify([loja(A, 'Kenji Sushi Bar'), loja(B, 'Tempero da Vó Lurdes')]), { status: 200 })
        return new Response('{}', { status: 200 })
      }),
    )
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <SeletorLoja />
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /Kenji Sushi Bar/ }, { timeout: 15000 }))
    const menu = await screen.findByRole('menu', { name: 'Lojas' })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      fireEvent.click(within(menu).getAllByRole('menuitemradio')[1]!)
      await screen.findByText(/Esta aba agora mostra/, undefined, { timeout: 15000 })
      // Tela pesada: o primeiro olhar depois da troca acontece depois de 8 s.
      await act(async () => {
        vi.advanceTimersByTime(12_000)
      })
      expect(screen.getByText(/Esta aba agora mostra/)).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Entendi' }))
      expect(screen.queryByText(/Esta aba agora mostra/)).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
