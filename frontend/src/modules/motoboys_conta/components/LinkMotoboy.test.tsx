// Link do motoboy na ficha: gera (mostra a URL uma vez), lista o estado e cancela. O corpo nunca leva loja_id.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/shared/ui'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { LinkMotoboy } from './LinkMotoboy'

const PESSOA = '33333333-3333-4333-8333-333333333333'
const LOJA = '11111111-1111-4111-8111-111111111111'
const LINK_ID = '44444444-4444-4444-8444-444444444444'
const TOKEN = 'tokenmuitosecreto'.padEnd(43, 'x')
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status })

const item = (estado: 'ativo' | 'revogado') => ({
  id: LINK_ID, estado, criado_em: '2026-12-16T12:00:00.000Z', expira_em: '2026-12-23T12:00:00.000Z',
  revogado_em: estado === 'revogado' ? '2026-12-16T13:00:00.000Z' : null, ultimo_acesso_em: null,
})

describe('LinkMotoboy', () => {
  let estado: 'ativo' | 'revogado' | null
  let chamadas: Array<{ url: string; metodo: string; corpo: unknown }>

  beforeEach(() => {
    estado = null
    chamadas = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET'
      chamadas.push({ url, metodo, corpo: init?.body ? JSON.parse(String(init.body)) : undefined })
      if (metodo === 'POST' && url.endsWith('/motoboy-links')) {
        estado = 'ativo'
        return json({ ...item('ativo'), token: TOKEN }, 201)
      }
      if (metodo === 'POST' && url.endsWith('/revogar')) {
        estado = 'revogado'
        return json(item('revogado'))
      }
      return json({ itens: estado ? [item(estado)] : [] })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function montar() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <LinkMotoboy pessoaId={PESSOA} lojaId={LOJA} />
        </ToastProvider>
      </QueryClientProvider>,
    )
  }

  it('o texto diz a verdade: vê o endereço, não vê telefone nem nome do cliente', async () => {
    montar()
    const texto = (await screen.findByText(/Ele vê o endereço da entrega/)).textContent ?? ''
    expect(texto).toContain('Não vê o telefone nem o nome do cliente.')
    expect(texto).not.toContain('nem endereço')
  })

  it('gera o link, mostra a URL com o token e depois cancela', async () => {
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Gerar link' }))
    expect(await screen.findByText(/Copie agora e envie ao motoboy/)).toBeTruthy()
    expect(await screen.findByDisplayValue(new RegExp(`/motoboy/${TOKEN}$`))).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Link do motoboy' })).toBeTruthy()

    const criar = chamadas.find((c) => c.metodo === 'POST' && c.url.endsWith('/motoboy-links'))!
    expect(criar.corpo).toEqual({ motoboy_id: PESSOA, validade_dias: 7 })
    expect(JSON.stringify(criar.corpo)).not.toContain('loja_id')

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar link' }))
    await waitFor(() => expect(screen.getByText('Revogado')).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Cancelar link' })).toBeNull()
    expect(screen.queryByDisplayValue(new RegExp(TOKEN))).toBeNull()
  })

  it('o token não aparece na lista de links', async () => {
    estado = 'ativo'
    montar()
    expect(await screen.findByText('Ativo')).toBeTruthy()
    expect(document.body.innerHTML).not.toContain(TOKEN)
  })
})
