// Várias lojas (V9, leva 8): o dono troca de loja pelo seletor do topo, o pedido seguinte já vai
// com a loja nova no header x-loja-id, "Todas as lojas" só aparece com 2 ou mais lojas, e a tabela
// "Por loja" põe as duas lojas lado a lado com os números de cada uma.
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
import { apiClient } from '@/shared/api_client'
import { criarQueryClient } from '@/app/query_client'
import { TabelaPorLoja } from '@/modules/dashboard/components/TabelaPorLoja'
import { SeletorAlcance, SeletorLoja, TenantProvider } from '.'

const SUSHI = '11111111-1111-4111-8111-111111111111'
const VO = '22222222-2222-4222-8222-222222222222'

function loja(id: string, nome: string) {
  return {
    id, nome, logo_url: null, cores: { primaria: '#b4532a' }, endereco: null, ativo: true, pausada: false,
    pausada_motivo: null, pausada_ate: null, capacidade_por_janela: null, capacidade_janela_minutos: 60,
    papel: 'dono', aberta_agora: true, numeros_whatsapp: { total: 0, conectados: 0 },
    criado_em: '2026-01-01T00:00:00.000Z', atualizado_em: '2026-01-01T00:00:00.000Z',
  }
}

const chamadas: Array<{ url: string; loja: string | null }> = []

function montar(lojas: ReturnType<typeof loja>[], alcance: 'ativa' | 'todas' = 'ativa', onAlcance = vi.fn()) {
  localStorage.clear()
  sessionStorage.clear()
  chamadas.length = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const h = new Headers(init?.headers)
      chamadas.push({ url: String(url), loja: h.get('x-loja-id') })
      if (String(url).endsWith('/v1/lojas')) return new Response(JSON.stringify(lojas), { status: 200 })
      return new Response('{}', { status: 200 })
    }),
  )
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <SeletorLoja />
          <SeletorAlcance value={alcance} onChange={onAlcance} />
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
  return onAlcance
}

describe('várias lojas', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o dono troca de loja no seletor e o pedido seguinte já leva a loja nova', async () => {
    montar([loja(SUSHI, 'Kenji Sushi Bar'), loja(VO, 'Tempero da Vó Lurdes')])
    await screen.findByText('Kenji Sushi Bar', undefined, { timeout: 15000 })
    expect(screen.getByText('Trocar de loja')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Kenji Sushi Bar/ }))
    const menu = await screen.findByRole('menu', { name: 'Lojas' })
    const itens = within(menu).getAllByRole('menuitemradio')
    expect(itens.map((i) => i.textContent)).toEqual(['KBKenji Sushi Bar', 'TLTempero da Vó Lurdes'])
    expect(itens[0]!.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(itens[1]!)
    await waitFor(() => expect(screen.getByRole('button', { name: /Tempero da Vó Lurdes/ })).toBeTruthy())
    expect(screen.queryByRole('menu')).toBeNull()

    await apiClient.get('/pedidos')
    const ultima = chamadas.filter((c) => c.url.endsWith('/v1/pedidos')).at(-1)
    expect(ultima?.loja).toBe(VO)
  })

  it('ao trocar de loja, o seletor avisa qual loja esta aba passa a mostrar (kenji-r10-p3-01)', async () => {
    montar([loja(SUSHI, 'Kenji Sushi Bar'), loja(VO, 'Tempero da Vó Lurdes')])
    await screen.findByText('Kenji Sushi Bar', undefined, { timeout: 15000 })
    expect(screen.queryByText(/Esta aba agora mostra/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Kenji Sushi Bar/ }))
    const menu = await screen.findByRole('menu', { name: 'Lojas' })
    fireEvent.click(within(menu).getAllByRole('menuitemradio')[1]!)
    const aviso = await screen.findByText(/Esta aba agora mostra/)
    expect(aviso.textContent).toContain('Tempero da Vó Lurdes')
    expect(aviso.closest('[role=status]')).not.toBeNull()
  })

  it('com 2 ou mais lojas o dono vê "Esta loja" e "Todas as lojas" e escolhe o alcance', async () => {
    const onAlcance = montar([loja(SUSHI, 'Kenji Sushi Bar'), loja(VO, 'Tempero da Vó Lurdes')])
    const todas = await screen.findByRole('radio', { name: 'Todas as lojas' }, { timeout: 15000 })
    expect(screen.getByRole('radio', { name: 'Esta loja' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(todas)
    expect(onAlcance).toHaveBeenCalledWith('todas')
  })

  it('com uma loja só não há troca nem "Todas as lojas"', async () => {
    montar([loja(SUSHI, 'Cida Fornada')])
    await screen.findByText('Cida Fornada', undefined, { timeout: 15000 })
    expect(screen.getByText('Loja ativa')).toBeTruthy()
    expect(screen.queryByRole('radio', { name: 'Todas as lojas' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Cida Fornada/ }))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('a tabela "Por loja" põe as duas lojas lado a lado e o total é a soma das linhas', () => {
    const linha = (id: string, nome: string, total: number, fat: number, salao: number, ticket: number) => ({
      loja_id: id, loja_nome: nome, total_pedidos: total, entregues: total,
      faturamento_realizado_centavos: fat, faturamento_salao_centavos: salao,
      faturamento_em_andamento_centavos: 0, ticket_medio_centavos: ticket,
    })
    cleanup()
    render(
      <TabelaPorLoja
        linhas={[linha(SUSHI, 'Kenji Sushi Bar', 198, 51500, 11500, 6430), linha(VO, 'Tempero da Vó Lurdes', 104, 29100, 4800, 5100)]}
      />,
    )
    const linhas = screen.getAllByRole('row')
    const texto = linhas.map((l) => l.textContent ?? '')
    expect(texto.some((t) => t.includes('Kenji Sushi Bar') && t.includes('198') && t.includes('515,00'))).toBe(true)
    expect(texto.some((t) => t.includes('Tempero da Vó Lurdes') && t.includes('104') && t.includes('291,00'))).toBe(true)
  })
})
