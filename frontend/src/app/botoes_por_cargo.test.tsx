// Tema 5, botões do gerente: com a grade padrão real de cada cargo (mapa gerado da api), cada botão
// do dono (conectar canal e número, trocar chave Pix, salvar recebimento, trocar senha da IA) só aparece
// se o endpoint que ele chama é liberado ao cargo. O gerente não vê nenhum deles; o dono vê todos.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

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
vi.mock('@/shared/meta_signup', () => ({
  useEmbeddedSignup: () => ({ disponivel: false, carregando: false, lancar: vi.fn(), cancelar: vi.fn() }),
}))

import { ToastProvider } from '@/shared/ui'
import { PADRAO_DA_LOJA, PERMISSAO_DO_ENDPOINT, type EndpointComPermissao } from '@/shared/permissoes'
import Canais from '@/modules/canais/pages/Canais'
import Numeros from '@/modules/canais/numeros/pages/Numeros'
import ConfiguracoesLlm from '@/modules/llm/pages/ConfiguracoesLlm'
import { PagamentoConfig } from '@/modules/pagamentos/components/PagamentoConfig'
import { PixConfig } from '@/modules/pagamentos/components/PixConfig'
import { criarQueryClient } from './query_client'

const CARGOS = Object.keys(PADRAO_DA_LOJA) as Array<keyof typeof PADRAO_DA_LOJA>

interface Botao {
  tela: string
  nome: string | RegExp
  endpoint: EndpointComPermissao
  montar: () => ReactElement
}

const BOTOES: Botao[] = [
  { tela: 'Canais', nome: /^Conectar$/, endpoint: 'PUT /canais', montar: () => <Canais /> },
  { tela: 'Números', nome: /Conectar número/, endpoint: 'POST /numeros', montar: () => <Numeros /> },
  { tela: 'Chave Pix', nome: /Salvar chave/, endpoint: 'PUT /pagamentos/pix', montar: () => <PixConfig /> },
  { tela: 'Recebimento', nome: 'Salvar configuração', endpoint: 'PUT /pagamentos/config', montar: () => <PagamentoConfig /> },
  { tela: 'Atendente (IA)', nome: /Trocar senha/, endpoint: 'PUT /llm/credencial', montar: () => <ConfiguracoesLlm /> },
]

const PIX = { loja_id: '22222222-2222-4222-8222-222222222222', tipo: 'aleatoria', ultimos4: '0000', titular: 'Loja', cidade: 'São Paulo', atualizado_em: '2026-12-01T12:00:00.000Z' }
const CONFIG_PAG = { pix_modo: 'chave_propria', encargo_modo: 'absorve', cartao_habilitado: false, atualizado_em: null }
const CREDENCIAL = {
  configurada: true, ativo: true, provedor: 'openrouter', ultimos4: '1234', modelo_preferido: null,
  validada_em: '2026-12-01T12:00:00.000Z', criado_em: '2026-12-01T12:00:00.000Z', atualizado_em: '2026-12-01T12:00:00.000Z',
}

function montar(grade: readonly string[], el: ReactElement) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const json = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200 })
      if (url.includes('/v1/acessos/minhas')) return json({ por_loja: { 'loja-1': grade } })
      if (url.includes('/v1/pagamentos/pix')) return json({ pix: PIX })
      if (url.includes('/v1/pagamentos/config')) return json(CONFIG_PAG)
      if (url.includes('/v1/llm/credencial')) return json(CREDENCIAL)
      if (url.endsWith('/v1/canais/pedidos')) return json({ pedidos: [] })
      if (url.endsWith('/v1/canais')) return json({ canais: [] })
      if (url.includes('/v1/numeros')) return json({ numeros: [] })
      return new Response('{}', { status: 404 })
    }),
  )
  return render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>{el}</ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe.each(CARGOS)('cargo da loja: %s', (cargo) => {
  const grade = PADRAO_DA_LOJA[cargo] as readonly string[]

  it.each(BOTOES)('$tela: o botão $nome só aparece se o cargo pode $endpoint', async (b) => {
    montar(grade, b.montar())
    const quer = (): HTMLElement | null => screen.queryAllByRole('button', { name: b.nome })[0] ?? null
    if (grade.includes(PERMISSAO_DO_ENDPOINT[b.endpoint])) {
      await waitFor(() => expect(quer()).not.toBeNull(), { timeout: 4000 })
    } else {
      // Espera a grade chegar: a chamada de permissões já voltou quando o texto do dono aparece ou o tempo passa.
      await waitFor(() => expect(vi.mocked(fetch).mock.calls.some((c) => String(c[0]).includes('/acessos/minhas'))).toBe(true))
      await new Promise((r) => setTimeout(r, 300))
      expect(quer()).toBeNull()
    }
  })
})

describe('o gerente não vê nenhum botão que só o dono usa', () => {
  const gerente = PADRAO_DA_LOJA.gerente as readonly string[]
  it('a grade padrão do gerente não libera nenhum destes endpoints', () => {
    for (const b of BOTOES) expect(gerente.includes(PERMISSAO_DO_ENDPOINT[b.endpoint]), `${b.tela}: ${b.endpoint}`).toBe(false)
  })
})
