// Verificação V4 (fase 1 das personas): o menu segue o cargo. A gerente vê o menu de gestão da loja e
// nada do que é só do dono (Minha fatura); o atendente vê só a operação. A grade de cada cargo é a
// mesma que a api devolve em /v1/acessos/minhas (a api tem o teste que confere essa grade com o catálogo).
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router'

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
const ONBOARDING = {
  loja_id: L1,
  etapas: [{ chave: 'horario', concluida: false, opcional: false, concluida_em: null }],
  concluidas: 0,
  total: 5,
  percentual: 0,
  completo: false,
  iniciado_em: '2026-01-01T00:00:00.000Z',
  primeiro_pedido_em: null,
  tempo_ate_primeiro_pedido_min: null,
}

function montar(papel: 'dono' | 'gerente' | 'atendente' | 'financeiro', grade: string[], rota = 'pedidos', atendeSalao?: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/realtime/stream')) return new Response(new ReadableStream<Uint8Array>(), { status: 200 })
      if (url.endsWith('/v1/lojas')) {
        return new Response(JSON.stringify([{ id: L1, nome: 'Kenji Sushi Bar', logo_url: null, cores: null, papel, ...(atendeSalao === undefined ? {} : { atende_salao: atendeSalao }) }]), { status: 200 })
      }
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(
          JSON.stringify({ por_loja: { [L1]: grade } }),
          { status: 200 },
        )
      }
      if (url.endsWith('/v1/onboarding')) return new Response(JSON.stringify(ONBOARDING), { status: 200 })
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

const GRADE_GERENTE = ['loja:gerir', 'lojas:gerir', 'pedidos:ver', 'pedidos:gerir', 'conversas:atender', 'relatorios:ver', 'clientes:ver', 'clientes:gerir', 'dados_sensiveis:revelar', 'pessoas:ver', 'pessoas:gerir', 'fiscal:ver', 'fiscal:gerir', 'custos:ver', 'contas_pagar:ver', 'contas_pagar:gerir', 'promocoes:ver', 'promocoes:gerir', 'cardapio:ver', 'cardapio:gerir', 'cardapio:disponibilidade', 'fluxo:ver', 'fluxo:gerir', 'conhecimento:ver', 'conhecimento:gerir', 'ia:ver', 'canais:ver', 'canais:gerir', 'conversas:ver', 'salao:ver', 'salao:operar', 'salao:gerir', 'caixa:ver', 'caixa:gerir', 'estoque_insumos:ver', 'estoque_insumos:gerir', 'estoque_itens:ver', 'estoque_itens:gerir', 'campanhas:ver', 'campanhas:gerir', 'fidelidade:ver', 'fidelidade:operar', 'fidelidade:gerir', 'disponibilidade:ver', 'disponibilidade:gerir', 'zonas_entrega:ver', 'zonas_entrega:gerir', 'numeros_whatsapp:ver', 'numeros_whatsapp:gerir', 'pagamentos:ver', 'pagamentos:gerir', 'roteirizacao:ver', 'roteirizacao:operar', 'roteirizacao:gerir', 'suporte_loja:gerir']
const GRADE_ATENDENTE = ['pedidos:ver', 'pedidos:gerir', 'conversas:atender', 'clientes:ver', 'clientes:gerir', 'cardapio:ver', 'cardapio:disponibilidade', 'fluxo:ver', 'conversas:ver', 'salao:ver', 'salao:operar', 'caixa:ver', 'caixa:gerir', 'estoque_itens:ver', 'fidelidade:ver', 'fidelidade:operar', 'disponibilidade:ver', 'zonas_entrega:ver', 'roteirizacao:ver', 'roteirizacao:operar']

// Grade padrão do financeiro (catálogo da api): dinheiro e relatórios, nada de cardápio, equipe, Pix, canais.
const GRADE_FINANCEIRO = ['relatorios:ver', 'custos:ver', 'caixa:ver', 'caixa:gerir', 'contas_pagar:ver', 'contas_pagar:gerir', 'fiscal:ver', 'fiscal:gerir']

const noMenu = (rotulo: string) => screen.queryAllByText(rotulo).length > 0

describe('menu por cargo', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('whaviso:nav-grupos', JSON.stringify({ operacao: true, cardapio: true, clientes: true, analise: true, financeiro: true, config: true }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('gerente: vê a gestão da loja e nada do que é só do dono', async () => {
    montar('gerente', GRADE_GERENTE)
    await screen.findAllByText('Kenji Sushi Bar', {}, { timeout: 60000 })
    await waitFor(() => expect(noMenu('Acessos')).toBe(true), { timeout: 60000 })
    for (const rotulo of ['Pedidos', 'Conversas', 'Cardápio', 'Relatórios', 'Pagamentos', 'Notas fiscais', 'Canais', 'Contas a pagar', 'Motoboys']) {
      expect(noMenu(rotulo), rotulo).toBe(true)
    }
    expect(noMenu('Minha fatura')).toBe(false)
    expect(noMenu('Falta pouco para abrir a sua loja')).toBe(false)
  })

  it('atendente: vê só a operação do dia, sem relatórios, dinheiro nem configuração', async () => {
    montar('atendente', GRADE_ATENDENTE)
    await screen.findAllByText('Kenji Sushi Bar', {}, { timeout: 60000 })
    await waitFor(() => expect(noMenu('Caixa')).toBe(true), { timeout: 60000 })
    for (const rotulo of ['Pedidos', 'Conversas', 'Cardápio']) expect(noMenu(rotulo), rotulo).toBe(true)
    for (const rotulo of [
      'Relatórios', 'Pagamentos', 'Custos do Whaviso', 'Contas a pagar', 'Notas fiscais', 'Canais', 'Acessos',
      'Pessoas', 'Motoboys', 'Campanhas', 'Promoções', 'Minha fatura',
    ]) {
      expect(noMenu(rotulo), rotulo).toBe(false)
    }
  })

  it('financeiro: vê caixa, contas a pagar, notas e relatórios; nada de cardápio, equipe, Pix, canais nem pedidos', async () => {
    montar('financeiro', GRADE_FINANCEIRO)
    await screen.findAllByText('Kenji Sushi Bar', {}, { timeout: 60000 })
    await waitFor(() => expect(noMenu('Caixa')).toBe(true), { timeout: 60000 })
    for (const rotulo of ['Relatórios', 'Contas a pagar', 'Notas fiscais', 'Custos do Whaviso']) {
      expect(noMenu(rotulo), rotulo).toBe(true)
    }
    for (const rotulo of [
      'Pedidos', 'Conversas', 'Cozinha', 'Entregas', 'Dashboard', 'Cardápio', 'Pagamentos', 'Canais', 'Acessos',
      'Pessoas', 'Motoboys', 'Clientes', 'Campanhas', 'Promoções', 'Atendente', 'Suporte', 'Minha fatura',
    ]) {
      expect(noMenu(rotulo), rotulo).toBe(false)
    }
  })

  it('cida-r14: o Salão só aparece no menu da loja que atende no salão', async () => {
    montar('gerente', GRADE_GERENTE, 'pedidos', false)
    await screen.findAllByText('Kenji Sushi Bar', {}, { timeout: 60000 })
    await waitFor(() => expect(noMenu('Acessos')).toBe(true), { timeout: 60000 })
    expect(noMenu('Caixa')).toBe(true)
    expect(noMenu('Salão')).toBe(false)
    cleanup()
    montar('gerente', GRADE_GERENTE, 'pedidos', true)
    await screen.findAllByText('Kenji Sushi Bar', {}, { timeout: 60000 })
    await waitFor(() => expect(noMenu('Salão')).toBe(true), { timeout: 60000 })
  })

  it('a grade vazia (convidado sem acesso) não mostra nenhuma área de gestão', async () => {
    montar('atendente', [])
    await screen.findAllByText('Kenji Sushi Bar', {}, { timeout: 60000 })
    await waitFor(() => expect(noMenu('Pedidos')).toBe(false), { timeout: 60000 })
    expect(noMenu('Relatórios')).toBe(false)
  })
})
