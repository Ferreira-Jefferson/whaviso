// Conectar e reconectar número são do dono (kenji-r3-007): a tela não oferece a ação à gerente
// e diz quem pode. O servidor continua sendo a autoridade (403); aqui a tela não promete o que nega.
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
  useTituloComLoja: (base: string) => `${base} · Loja 1`,
}))
// O texto do estado vazio depende da janela da Meta (VITE_META_*). O teste fixa "sem janela"
// para não depender do frontend/.env da máquina que roda a suíte.
vi.mock('@/shared/meta_signup', () => ({
  useEmbeddedSignup: () => ({ disponivel: false, carregando: false, lancar: vi.fn(), cancelar: vi.fn() }),
}))

import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import Numeros from './Numeros'

const NUMERO = {
  id: '11111111-1111-4111-8111-111111111111',
  loja_id: '22222222-2222-4222-8222-222222222222',
  phone_number_id: 'PN1',
  waba_id: 'W1',
  status: 'conectado',
  verificado: true,
  estado: { codigo: 'ok', rotulo: 'WhatsApp em dia', tom: 'sucesso' },
  pausado_motivo: null,
  pausado_por: null,
  pausado_em: null,
  criado_em: '2026-12-01T12:00:00.000Z',
}

function stubApi(permissoes: string[], numeros: unknown[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(JSON.stringify({ por_loja: { 'loja-1': permissoes } }), { status: 200 })
      }
      if (url.includes('/v1/numeros')) return new Response(JSON.stringify({ numeros }), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
}

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>
        <Numeros />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Números: conectar é do dono', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o título diz a loja ativa (kenji-r10-p3-02)', async () => {
    stubApi(['numeros_whatsapp:ver'], [])
    renderizar()
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Números · Loja 1')
  })

  it('gerente sem números: não vê "Conectar número" e lê quem pode', async () => {
    stubApi(['numeros_whatsapp:ver', 'numeros_whatsapp:gerir'], [])
    renderizar()
    await screen.findByText('Nenhum número conectado')
    await screen.findByText(/Só o dono da conta conecta ou reconecta/)
    expect(screen.queryByRole('button', { name: /Conectar número/ })).toBeNull()
  })

  it('dono sem números e sem a janela da Meta lê que vai colar código e IDs (kenji-r5)', async () => {
    stubApi(['numeros_whatsapp:ver', 'numeros_whatsapp:gerir', 'numeros_whatsapp:conectar'], [])
    renderizar()
    await screen.findByText('Nenhum número conectado')
    expect(screen.getByText(/colar três dados da Meta/)).toBeTruthy()
    expect(screen.queryByText(/Uma janela da Meta/)).toBeNull()
  })

  it('gerente com número: pausa continua, reconectar some', async () => {
    stubApi(['numeros_whatsapp:ver', 'numeros_whatsapp:gerir'], [NUMERO])
    renderizar()
    await screen.findByRole('button', { name: /Pausar/ })
    await waitFor(() => expect(screen.getByText(/Só o dono da conta conecta ou reconecta/)).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Reconectar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Conectar número/ })).toBeNull()
  })

  it('dono vê Conectar número e Reconectar, sem o aviso', async () => {
    stubApi(['numeros_whatsapp:ver', 'numeros_whatsapp:gerir', 'numeros_whatsapp:conectar'], [NUMERO])
    renderizar()
    await screen.findByRole('button', { name: /Reconectar/ })
    expect(screen.getByRole('button', { name: /Conectar número/ })).toBeTruthy()
    expect(screen.queryByText(/Só o dono da conta conecta ou reconecta/)).toBeNull()
  })

  it('número pausado mostra motivo, autor e data da pausa', async () => {
    stubApi(['numeros_whatsapp:ver', 'numeros_whatsapp:gerir'], [
      { ...NUMERO, status: 'pausado', estado: { codigo: 'pausado', rotulo: 'Número pausado', tom: 'atencao' }, pausado_motivo: 'Chip em revisão', pausado_por: 'Ana', pausado_em: '2026-12-10T15:00:00.000Z' },
    ])
    renderizar()
    await screen.findByText(/Motivo: Chip em revisão/)
    expect(screen.getByText(/Pausado por Ana em/)).toBeTruthy()
  })
})
