// helena-r14-003: sem permissão, a Cobrança mostra só o aviso, sem abas nem filtros.
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { criarQueryClient } from '@/app/query_client'
import { ToastProvider } from '@/shared/ui'
import Cobranca from './Cobranca'

describe('Cobranca sem permissão', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: { code: 'proibido', message: 'Sem acesso' } }), { status: 403 })),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra Sem permissão e esconde abas e filtros', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <MemoryRouter>
          <ToastProvider>
            <Cobranca />
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await screen.findByText('Sem permissão')
    expect(screen.queryByRole('tab')).toBeNull()
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByText('Assinaturas', { selector: '[role="tab"]' })).toBeNull()
  })
})
