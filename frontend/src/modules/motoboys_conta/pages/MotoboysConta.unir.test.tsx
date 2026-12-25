// Unir motoboys pela tela (patricia): com um cadastro só não há o que unir; com dois, o dono escolhe o
// outro cadastro, clica em Unir e a tela mostra uma pessoa só, com as duas lojas.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

// Peça de várias lojas, com teste próprio em shared/trazer_de_loja.
vi.mock('@/shared/trazer_de_loja', () => ({ TrazerDeLoja: () => null, AvisoSoDestaLoja: () => null }))
vi.mock('@/shared/tenant', () => ({ useTenant: () => ({ lojas: [], lojaAtiva: null }) }))
import { definirLojaAtiva } from '@/shared/api_client'
import { ToastProvider } from '@/shared/ui'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import MotoboysConta from './MotoboysConta'

const L1 = '11111111-1111-4111-8111-111111111111'
const L2 = '22222222-2222-4222-8222-222222222222'
const G1 = '33333333-3333-4333-8333-333333333333'
const G2 = '66666666-6666-4666-8666-666666666666'
const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200 })

const lojas = [
  { id: L1, nome: 'Fornada Moema', pode_gerir: true },
  { id: L2, nome: 'Fornada Campo Belo', pode_gerir: true },
]
const linha = (g: string, lojaId: string, lojaNome: string, motoboyId: string) => ({
  id: g,
  nome: 'Kenji',
  veiculo: 'moto',
  lojas: [{ loja_id: lojaId, loja_nome: lojaNome, motoboy_id: motoboyId, pessoa_id: motoboyId.replace(/^7/, '8'), ativo: true, pode_gerir: true }],
})
const M1 = '77777777-7777-4777-8777-777777777777'
const M2 = '78888888-7777-4777-8777-777777777777'

function montar(itens: unknown[], aoUnir?: (url: string, corpo: unknown) => unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/unir') && init?.method === 'POST') return json(aoUnir!(url, JSON.parse(String(init.body))))
      if (url.includes('/v1/motoboys-conta')) return json({ itens, lojas })
      return json({})
    }),
  )
  definirLojaAtiva(L1)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter>
          <MotoboysConta />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('MotoboysConta: unir cadastros', () => {
  beforeAll(() => {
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
    definirLojaAtiva(null)
  })

  it('com um cadastro só, não oferece "Unir"', async () => {
    montar([linha(G1, L1, 'Fornada Moema', M1)])
    await screen.findAllByText('Kenji')
    expect(screen.queryByRole('button', { name: 'Unir' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: /Unir outro cadastro/ })).toBeNull()
  })

  it('com dois cadastros, "Unir" fica desligado até escolher e depois manda o outro cadastro para a api', async () => {
    const chamadas: Array<{ url: string; corpo: unknown }> = []
    montar([linha(G1, L1, 'Fornada Moema', M1), linha(G2, L2, 'Fornada Campo Belo', M2)], (url, corpo) => {
      chamadas.push({ url, corpo })
      return {
        itens: [
          {
            id: G1,
            nome: 'Kenji',
            veiculo: 'moto',
            lojas: [
              { loja_id: L1, loja_nome: 'Fornada Moema', motoboy_id: M1, pessoa_id: '87777777-7777-4777-8777-777777777777', ativo: true, pode_gerir: true },
              { loja_id: L2, loja_nome: 'Fornada Campo Belo', motoboy_id: M2, pessoa_id: '88888888-7777-4777-8777-777777777777', ativo: true, pode_gerir: true },
            ],
          },
        ],
        lojas,
      }
    })
    const seletor = (await screen.findAllByRole('combobox', { name: 'Unir outro cadastro a Kenji' }))[0]! as HTMLSelectElement
    const botao = screen.getAllByRole('button', { name: 'Unir' })[0]! as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    fireEvent.change(seletor, { target: { value: G2 } })
    expect(botao.disabled).toBe(false)
    fireEvent.click(botao)
    expect(await screen.findByText('Cadastros unidos.')).toBeTruthy()
    expect(chamadas).toHaveLength(1)
    expect(chamadas[0]!.url).toContain(`/motoboys-conta/${G1}/unir`)
    expect(chamadas[0]!.corpo).toEqual({ outro_id: G2 })
    // Depois de unir, sobra uma pessoa só, que atende nas duas lojas.
    expect(await screen.findAllByText('Fornada Campo Belo')).not.toHaveLength(0)
    expect(screen.queryByRole('combobox', { name: 'Unir outro cadastro a Kenji' })).toBeNull()
  })
})
