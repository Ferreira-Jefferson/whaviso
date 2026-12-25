// "Quanto você deve aos motoboys": totais, explicação do que ficou de fora e bloco escondido sem permissão.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

const tenant = vi.hoisted(() => ({ lojas: [{ id: 'a', nome: 'Marmitaria' }] }))
vi.mock('@/shared/tenant', () => ({ useTenant: () => ({ lojas: tenant.lojas, lojaAtiva: tenant.lojas[0] }) }))

import { AcertoDevido } from './AcertoDevido'

const L1 = '11111111-1111-4111-8111-111111111111'
const M1 = '22222222-2222-4222-8222-222222222222'
const G1 = '33333333-3333-4333-8333-333333333333'

function motoboy(extra: Partial<{ entregas_sem_taxa: number; pedidos_com_problema: number; qtd_entregas: number; qtd_entregas_a_pagar: number; a_pagar_centavos: number }> = {}) {
  return {
    motoboy_conta_id: G1,
    motoboy_nome: 'Diego',
    qtd_entregas: 4,
    qtd_entregas_a_pagar: 4,
    entregas_sem_taxa: 0,
    pedidos_com_problema: 0,
    total_centavos: 1500,
    a_pagar_centavos: 1500,
    lojas: [{
      loja_id: L1, loja_nome: 'Marmitaria', motoboy_id: M1, regime_pagamento: 'por_entrega', qtd_entregas: 4,
      entregas_centavos: 1500, fixo_centavos: 0, ajustes_centavos: 0, total_centavos: 1500, a_pagar_centavos: 1500, pago: false,
    }],
    lancamentos: [],
    ...extra,
  }
}

function resposta(motoboys: unknown[], total = 1500) {
  return new Response(JSON.stringify({ de: '2026-12-15', ate: '2026-12-15', total_centavos: total, a_pagar_centavos: total, depois_centavos: 0, depois_a_partir_de: null, motoboys }), { status: 200 })
}

function montar() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><AcertoDevido /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AcertoDevido', () => {
  beforeEach(() => vi.unstubAllGlobals())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra entregas concluídas, total e a regra da conta', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta([motoboy()])))
    montar()
    expect(await screen.findByText('4 entregas a pagar')).toBeTruthy()
    expect(screen.getAllByText(/R\$\s*15,00/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Regra da conta: o motoboy recebe pela taxa da zona/)).toBeTruthy()
    expect(screen.queryByText(/não tem taxa/)).toBeNull()
    expect(screen.queryByText(/ficou fora da conta|ficaram fora da conta/)).toBeNull()
  })

  it('com mais de uma loja, diz de qual é a dívida e mostra o fixo, mesmo quando só uma deve', async () => {
    tenant.lojas = [{ id: 'a', nome: 'Marmitaria' }, { id: 'b', nome: 'Centro' }]
    const m = motoboy()
    m.lojas[0]!.fixo_centavos = 1000
    vi.stubGlobal('fetch', vi.fn(async () => resposta([m])))
    montar()
    expect(await screen.findByText(/^Marmitaria \(fixo do período: R\$\s*10,00\)$/)).toBeTruthy()
    tenant.lojas = [{ id: 'a', nome: 'Marmitaria' }]
  })
  it('explica a entrega sem taxa (fora da área) e o pedido com problema', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta([motoboy({ entregas_sem_taxa: 1, pedidos_com_problema: 1 })])))
    montar()
    expect(await screen.findByText(/1 dessas entregas não tem taxa/)).toBeTruthy()
    expect(screen.getByText(/vale R\$ 0,00\. Para pagar, cadastre a taxa da zona ou lance um ajuste/)).toBeTruthy()
    expect(screen.getByText(/1 pedido com problema ficou fora da conta/)).toBeTruthy()
    expect(screen.getByText(/só recebe por entrega concluída/)).toBeTruthy()
  })

  it('usa o plural quando há mais de uma', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta([motoboy({ entregas_sem_taxa: 2, pedidos_com_problema: 3 })])))
    montar()
    expect(await screen.findByText(/2 dessas entregas não têm taxa/)).toBeTruthy()
    expect(screen.getByText(/3 pedidos com problema ficaram fora da conta/)).toBeTruthy()
  })

  it('o que já foi pago não aparece como a pagar', async () => {
    const pago = motoboy({ a_pagar_centavos: 0 })
    vi.stubGlobal('fetch', vi.fn(async () => resposta([pago], 0)))
    montar()
    expect(await screen.findByText('4 entregas a pagar')).toBeTruthy()
    expect(screen.queryByText(/R\$\s*15,00/)).toBeNull()
    expect(screen.getByText(/Total a pagar:/).textContent).toMatch(/R\$\s*0,00/)
  })

  it('pede até amanhã para incluir a entrega que caiu no próximo acerto aberto', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-16T15:00:00Z') })
    const f = vi.fn<(url: string) => Promise<Response>>(async () => resposta([], 0))
    vi.stubGlobal('fetch', f)
    montar()
    await screen.findByText('Nenhuma entrega feita hoje.')
    expect(f.mock.calls[0]![0]).toContain('de=2026-12-16')
    expect(f.mock.calls[0]![0]).toContain('ate=2026-12-17')
    vi.useRealTimers()
  })

  it('sem entrega no período, avisa; trocar para o mês pede o mês', async () => {
    const f = vi.fn<(url: string) => Promise<Response>>(async () => resposta([], 0))
    vi.stubGlobal('fetch', f)
    montar()
    expect(await screen.findByText('Nenhuma entrega feita hoje.')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Este mês' }))
    expect(await screen.findByText('Nenhuma entrega feita neste mês.')).toBeTruthy()
    expect(f.mock.calls.at(-1)![0]).toContain('de=2026-12-01')
  })

  it('sem permissão (403), o bloco some', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ error: { code: 'proibido', message: 'Sem permissão' } }), { status: 403 },
    )))
    montar()
    await vi.waitFor(() => expect(screen.queryByText('Quanto você deve aos motoboys')).toBeNull())
  })
})
