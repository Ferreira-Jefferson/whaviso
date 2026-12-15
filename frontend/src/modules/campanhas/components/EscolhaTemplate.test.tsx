// patricia-r3-002: lista de mensagens vazia não deixa a dona sem caminho. A tela explica o que é o
// template, quem aprova (a Meta), o que ela faz (chamado em Suporte) e que o rascunho pode esperar.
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
import { EscolhaTemplate } from './EscolhaTemplate'
import { mensagemPublicoVazio } from '../estados'

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <MemoryRouter>
        <EscolhaTemplate value="" onChange={() => undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('EscolhaTemplate sem mensagens', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ itens: [] }), { status: 200 })),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('explica o que é, quem aprova e leva ao Suporte', async () => {
    renderizar()
    await screen.findByText(/Ainda não há mensagem de divulgação nesta loja/)
    expect(screen.getByText(/precisa aprovar/)).toBeTruthy()
    const link = screen.getByRole('link', { name: 'Suporte' })
    expect(link.getAttribute('href')).toBe('/suporte')
    expect(screen.getByText(/salve o rascunho e escolha a mensagem depois/)).toBeTruthy()
  })
})

describe('mensagemPublicoVazio', () => {
  it('separa "ninguém no público" de "todos recusaram marketing"', () => {
    expect(mensagemPublicoVazio(0)).toMatch(/Nenhum cliente da loja se encaixa/)
    expect(mensagemPublicoVazio(1)).toMatch(/O único cliente deste público pediu para não receber/)
    expect(mensagemPublicoVazio(4)).toMatch(/Os 4 clientes deste público pediram para não receber/)
  })
})
