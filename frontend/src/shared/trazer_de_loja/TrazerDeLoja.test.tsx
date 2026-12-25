// Trazer de outra loja: só aparece quando faz sentido, diz de onde vem e para onde vai, manda a loja
// de destino fixa no header e mostra o resultado de cada área.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

const FELIX = '11111111-1111-4111-8111-111111111111'
const VILA = '22222222-2222-4222-8222-222222222222'
const TERCEIRA = '33333333-3333-4333-8333-333333333333'
const L = (id: string, nome: string, ativo = true) => ({ id, nome, ativo })
const tenant = vi.hoisted(() => ({
  lojas: [] as { id: string; nome: string; ativo: boolean }[],
  permissoes: new Set<string>(),
}))
vi.mock('@/shared/tenant', () => ({
  useTenant: () => ({ lojas: tenant.lojas, lojaAtiva: tenant.lojas[0] ?? null }),
  usePermissoesDaLojaAtiva: () => tenant.permissoes,
}))

import { TrazerDeLoja, type AreaTrazer } from '.'

const GERIR = ['cardapio:gerir', 'zonas_entrega:gerir', 'pessoas:gerir']
const chamadas: { url: string; loja: string | null; corpo: unknown }[] = []

function montar(lojas: ReturnType<typeof L>[], areas?: AreaTrazer[], permissoes = GERIR) {
  chamadas.length = 0
  tenant.lojas = lojas
  tenant.permissoes = new Set(permissoes)
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    chamadas.push({ url: String(url), loja: new Headers(init.headers).get('x-loja-id'), corpo: JSON.parse(String(init.body)) })
    if (String(url).includes('/zonas/')) {
      return new Response(JSON.stringify({ error: { code: 'x', message: 'Sem permissão nesta loja.' } }), { status: 403 })
    }
    return new Response(JSON.stringify({ copiados: 17, ignorados: 2 }), { status: 200 })
  }))
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <TrazerDeLoja areas={areas} />
    </QueryClientProvider>,
  )
}
const botao = () => screen.queryByRole('button', { name: 'Trazer de outra loja' })

describe('TrazerDeLoja', () => {
  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute('open') }
  })
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('não aparece com uma loja só, com a outra desativada nem sem permissão', () => {
    montar([L(VILA, 'Villarejo')])
    expect(botao()).toBeNull()
    cleanup()
    montar([L(VILA, 'Villarejo'), L(FELIX, 'Félix', false)])
    expect(botao()).toBeNull()
    cleanup()
    montar([L(VILA, 'Villarejo'), L(FELIX, 'Félix')], undefined, [])
    expect(botao()).toBeNull()
  })

  it('manda só o que ficou marcado, com o destino no header, e mostra acerto e erro por área', async () => {
    montar([L(VILA, 'Villarejo'), L(FELIX, 'Félix')])
    fireEvent.click(botao()!)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Funcionários' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Motoboys' }))
    fireEvent.click(screen.getByRole('button', { name: 'Trazer para Villarejo' }))

    await screen.findByText(/17 itens trazidos\. 2 já existiam aqui e ficaram como estavam\./)
    expect(screen.getByText(/Sem permissão nesta loja\./)).toBeTruthy()
    expect(chamadas.map((c) => c.url.replace(/^.*\/v1/, ''))).toEqual(['/cardapio/trazer', '/zonas/trazer'])
    for (const c of chamadas) expect(c).toMatchObject({ loja: VILA, corpo: { loja_origem_id: FELIX } })
  })

  it('com várias lojas, escolhe a origem; tela de uma área não pergunta o que trazer', async () => {
    montar([L(VILA, 'Villarejo'), L(FELIX, 'Félix'), L(TERCEIRA, 'Centro')], ['motoboys'])
    fireEvent.click(botao()!)
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getByText(/Diária e valor fixo não vêm/)).toBeTruthy()
    const confirmar = screen.getByRole('button', { name: 'Trazer para Villarejo' }) as HTMLButtonElement
    expect(confirmar.disabled).toBe(true)
    fireEvent.change(screen.getByRole('combobox', { name: 'Trazer de' }), { target: { value: TERCEIRA } })
    fireEvent.click(confirmar)
    await waitFor(() => expect(chamadas).toHaveLength(1))
    expect(chamadas[0]).toMatchObject({ loja: VILA, corpo: { loja_origem_id: TERCEIRA } })
    expect(chamadas[0]!.url).toContain('/motoboys-conta/trazer')
  })

  it('sem nada marcado, não deixa trazer', () => {
    montar([L(VILA, 'Villarejo'), L(FELIX, 'Félix')], ['cardapio', 'entrega'])
    fireEvent.click(botao()!)
    for (const c of screen.getAllByRole('checkbox')) fireEvent.click(c)
    expect((screen.getByRole('button', { name: 'Trazer para Villarejo' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
