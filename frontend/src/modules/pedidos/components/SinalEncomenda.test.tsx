// Patrícia (L8S): cobrar o sinal por Pix é opcional. Loja que pede sinal cobra o sinal e mostra o que
// falta; loja que não pede deixa cobrar o total só se o dono quiser.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
import { TenantProvider } from '@/shared/tenant'
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import type { PedidoDetalheSaida } from '@/shared/contracts/_generated/pedidos'
import { SinalEncomenda } from './SinalEncomenda'

const L1 = '11111111-1111-4111-8111-111111111111'
const LOJAS = [{ id: L1, nome: 'Doces da Patrícia', logo_url: null, cores: { primaria: '#b4532a' } }]
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status })
const AGORA = '2026-12-15T12:00:00.000Z'

function pedido(sinal: number, extra: Partial<PedidoDetalheSaida> = {}): PedidoDetalheSaida {
  return { id: '22222222-2222-4222-8222-222222222222', total_centavos: 20000, sinal_centavos: sinal, falta_receber_centavos: Math.max(0, (extra.total_centavos ?? 20000) - sinal), agendado_para: AGORA, ...extra } as PedidoDetalheSaida
}

describe('SinalEncomenda', () => {
  let percentual: number | null = 50
  let pixModo: 'chave_propria' | 'intermediado' = 'chave_propria'
  let corpos: unknown[] = []
  let respostaPix: Response
  let corposSinal: unknown[] = []

  beforeEach(() => {
    localStorage.clear()
    percentual = 50
    pixModo = 'chave_propria'
    corpos = []
    corposSinal = []
    respostaPix = json({
      id: '33333333-3333-4333-8333-333333333333', loja_id: L1, pedido_id: '22222222-2222-4222-8222-222222222222', status: 'pendente',
      valor_centavos: 10000, txid: 'ABC', br_code: '000201BRCODE', expira_em: AGORA, pago_em: null, criado_em: AGORA, atualizado_em: AGORA,
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/v1/lojas')) return json(LOJAS)
        if (url.includes('/disponibilidade/agendamento')) {
          return json({ agendamento: { modo: 'desligado', inicio: null, fim: null, dias: [], antecedencia_min_horas: null, sinal_percentual: percentual, atualizado_em: AGORA } })
        }
        if (url.endsWith('/v1/pagamentos/config')) {
          return json({ pix_modo: pixModo, encargo_modo: 'absorve', cartao_habilitado: false, atualizado_em: null })
        }
        if (url.includes('/v1/pedidos/') && url.endsWith('/sinal')) {
          corposSinal.push(JSON.parse(String(init?.body ?? '{}')))
          return json({ ...pedido(5000), forma_pagamento: null })
        }
        if (url.includes('/v1/pagamentos/pedidos/')) {
          corpos.push(JSON.parse(String(init?.body ?? '{}')))
          return respostaPix
        }
        return new Response('{}', { status: 404 })
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function abrir(sinal: number, extra: Partial<PedidoDetalheSaida> = {}) {
    return render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <TenantProvider>
            <ToastProvider>
              <SinalEncomenda p={pedido(sinal, extra)} />
            </ToastProvider>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
  }

  it('loja que pede 50%: mostra sinal pago, falta receber e cobra o sinal por Pix', async () => {
    abrir(0)
    expect(await screen.findByText(/A loja pede 50% de sinal/)).toBeTruthy()
    expect(screen.getByText(/Sinal pago:/).textContent).toContain('Falta receber: R$ 200,00')
    fireEvent.click(await screen.findByRole('button', { name: /Cobrar sinal de R\$ 100,00 por Pix/ }))
    await waitFor(() => expect(corpos).toEqual([{ modo: 'automatico' }]))
    expect(await screen.findByDisplayValue('000201BRCODE')).toBeTruthy()
  })

  it('Pix pela chave da loja: manda marcar como pago em Pagamentos', async () => {
    abrir(0)
    fireEvent.click(await screen.findByRole('button', { name: /Cobrar sinal de R\$ 100,00 por Pix/ }))
    expect(await screen.findByText(/marque como pago em Pagamentos/)).toBeTruthy()
  })

  it('Pix intermediado pelo Asaas: diz que concilia sozinho e não manda marcar à mão', async () => {
    pixModo = 'intermediado'
    abrir(0)
    fireEvent.click(await screen.findByRole('button', { name: /Cobrar sinal de R\$ 100,00 por Pix/ }))
    expect(await screen.findByText(/concilia sozinho/)).toBeTruthy()
    expect(screen.queryByText(/marque como pago/)).toBeNull()
  })

  it('com o sinal já pago, mostra "Sinal pago" e "Falta receber" e oferece cobrar o restante', async () => {
    abrir(10000)
    expect(await screen.findByRole('button', { name: /Cobrar o restante de R\$ 100,00 por Pix/ })).toBeTruthy()
    expect(screen.getByText(/Sinal pago:/).textContent).toContain('R$ 100,00')
    expect(screen.getByText(/Sinal pago:/).textContent).toContain('Falta receber: R$ 100,00')
    expect(screen.queryByRole('button', { name: /Cobrar tudo/ })).toBeNull()
  })

  it('loja que não pede sinal: avisa e deixa cobrar o total só se o dono quiser', async () => {
    percentual = null
    abrir(0)
    expect(await screen.findByText(/Esta loja não pede sinal/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Cobrar sinal/ })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: /Cobrar R\$ 200,00 por Pix/ }))
    await waitFor(() => expect(corpos).toEqual([{ modo: 'total' }]))
  })

  it('mostra o erro da api em português quando não dá para cobrar', async () => {
    respostaPix = json({ error: { code: 'pix_nao_configurado', message: 'A loja ainda não cadastrou a chave Pix' } }, 422)
    abrir(0)
    fireEvent.click(await screen.findByRole('button', { name: /Cobrar sinal de R\$ 100,00 por Pix/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('chave Pix')
  })

  it('o sinal registrado à mão leva a forma escolhida (dinheiro por padrão), para o caixa contar certo', async () => {
    abrir(0)
    const select = (await screen.findByLabelText('Forma do sinal')) as HTMLSelectElement
    expect(select.value).toBe('dinheiro')
    fireEvent.change(screen.getByLabelText('Valor do sinal recebido'), { target: { value: '50' } })
    fireEvent.change(select, { target: { value: 'pix' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar sinal' }))
    await waitFor(() => expect(corposSinal).toEqual([{ sinal_centavos: 5000, sinal_forma: 'pix' }]))
  })

  it('sinal de R$ 110 num pedido de R$ 227 com 50%: cobra só os R$ 3,50 que faltam do sinal', async () => {
    abrir(11000, { total_centavos: 22700 })
    expect(await screen.findByText(/A loja pede 50% de sinal \(R\$ 113,50\)/)).toBeTruthy()
    expect(await screen.findByRole('button', { name: /Cobrar sinal de R\$ 3,50 por Pix/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Cobrar tudo \(R\$ 117,00\) por Pix/ })).toBeTruthy()
  })

  it('pedido entregue ou retirado não diz que falta receber (patricia-r7v-15)', async () => {
    abrir(7500, { total_centavos: 15000, status: 'entregue', falta_receber_centavos: 0 })
    expect((await screen.findByText(/Sinal pago:/)).textContent).toContain('Falta receber: R$ 0,00')
    expect(screen.queryByRole('button', { name: /Cobrar/ })).toBeNull()
  })

  it('o botão Salvar sinal não tira o foco do campo ao apertar, para o primeiro clique salvar (patricia-r7v-16)', async () => {
    abrir(0)
    fireEvent.change(await screen.findByLabelText('Valor do sinal recebido'), { target: { value: '50' } })
    const botao = screen.getByRole('button', { name: 'Salvar sinal' })
    expect(fireEvent.mouseDown(botao)).toBe(false) // preventDefault: o campo mantém o foco
    fireEvent.click(botao)
    await waitFor(() => expect(corposSinal).toEqual([{ sinal_centavos: 5000, sinal_forma: 'dinheiro' }]))
  })
})
