// A loja ativa fica sempre visível no topo. Não há aviso com tempo ao trocar de loja: o seletor só
// avisa quando OUTRA aba do navegador mostra outra loja (tema 26, BroadcastChannel).
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { criarQueryClient } from '@/app/query_client'
import { SeletorLoja, TenantProvider } from '.'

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

function montar() {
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
}

describe('loja ativa sempre visível', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('avisa, sem prazo, quando outra aba mostra outra loja, e some quando as duas voltam à mesma', { timeout: 30000 }, async () => {
    montar()
    await screen.findByRole('button', { name: /Kenji Sushi Bar/ }, { timeout: 15000 })
    const outra = new BroadcastChannel('whaviso:loja-ativa')
    try {
      outra.postMessage({ tipo: 'estado', aba: 'outra-aba', lojaId: B, nome: 'Tempero da Vó Lurdes' })
      const aviso = await screen.findByText(/Outra aba mostra/)
      expect(aviso.textContent).toContain('Tempero da Vó Lurdes')
      outra.postMessage({ tipo: 'estado', aba: 'outra-aba', lojaId: A, nome: 'Kenji Sushi Bar' })
      await waitFor(() => expect(screen.queryByText(/Outra aba mostra/)).toBeNull())
    } finally {
      outra.close()
    }
  })

  it('conta às outras abas qual loja esta aba mostra, ao ser perguntada', { timeout: 30000 }, async () => {
    montar()
    await screen.findByRole('button', { name: /Kenji Sushi Bar/ }, { timeout: 15000 })
    const outra = new BroadcastChannel('whaviso:loja-ativa')
    const recebidas: unknown[] = []
    outra.onmessage = (e) => recebidas.push(e.data)
    try {
      outra.postMessage({ tipo: 'pergunta', aba: 'outra-aba' })
      await waitFor(() => expect(recebidas).toContainEqual(expect.objectContaining({ tipo: 'estado', lojaId: A, nome: 'Kenji Sushi Bar' })))
    } finally {
      outra.close()
    }
  })

  it('trocar de loja não abre aviso com tempo: o botão do topo já mostra a loja nova', { timeout: 30000 }, async () => {
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Kenji Sushi Bar/ }, { timeout: 15000 }))
    const menu = await screen.findByRole('menu', { name: 'Lojas' })
    fireEvent.click(within(menu).getAllByRole('menuitemradio')[1]!)
    await screen.findByRole('button', { name: /Tempero da Vó Lurdes/ })
    expect(screen.queryByText(/Esta aba agora mostra/)).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })
})
