// Fluxo de LGPD: a operadora escolhe conta e loja, informa telefone e motivo, confirma, e o corpo
// enviado leva só loja, telefone e motivo (helena-r8v-44). Sem a permissão, aparece "Sem permissão".
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
import { criarQueryClient } from '@/app/query_client'
import { AnonimizarCliente } from './AnonimizarCliente'

const CONTA = '11111111-1111-4111-8111-111111111111'
const LOJA = '22222222-2222-4222-8222-222222222222'
const CLIENTE = '33333333-3333-4333-8333-333333333333'

let proibido = false

function montar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <AnonimizarCliente />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('AnonimizarCliente', () => {
  beforeEach(() => {
    localStorage.clear()
    proibido = false
    // jsdom não implementa <dialog>.showModal.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes('/plataforma-usuarios/contas') && proibido) {
          return new Response(JSON.stringify({ error: { code: 'proibido', message: 'Sem permissão' } }), { status: 403 })
        }
        if (url.includes(`/plataforma-usuarios/contas/${CONTA}`)) {
          return new Response(
            JSON.stringify({
              id: CONTA, nome: 'Marmitaria', criado_em: '2026-01-01T00:00:00.000Z', dono_user_id: null,
              situacao: 'ativa', saude_whatsapp: 'ok',
              lojas: [{ id: LOJA, nome: 'Loja Centro', ativo: true, criado_em: '2026-01-01T00:00:00.000Z', codigo_publico: 'abc', numero: null }],
              membros: [], assinatura: null,
            }),
            { status: 200 },
          )
        }
        if (url.includes('/plataforma-usuarios/contas')) {
          return new Response(
            JSON.stringify({
              itens: [{ id: CONTA, nome: 'Marmitaria', criado_em: '2026-01-01T00:00:00.000Z', situacao: 'ativa', qtd_lojas: 1, qtd_lojas_ativas: 1, nomes_lojas: ['Marmitaria'], saude_whatsapp: 'ok' }],
              proximoCursor: null,
            }),
            { status: 200 },
          )
        }
        if (url.endsWith('/plataforma-lgpd/anonimizar-cliente') && init?.method === 'POST') {
          return new Response(JSON.stringify({ cliente_id: CLIENTE, enderecos_anonimizados: 2, pedidos_mantidos: 3 }), { status: 200 })
        }
        return new Response('{}', { status: 200 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('anonimiza com loja, telefone e motivo e mostra o resultado', async () => {
    montar()
    fireEvent.change(screen.getByLabelText(/buscar a conta/i), { target: { value: 'Marm' } })
    const conta = await screen.findByRole('combobox', { name: 'Conta' }, { timeout: 4000 })
    await screen.findByRole('option', { name: /^Marmitaria: Marmitaria$/ })
    fireEvent.change(conta, { target: { value: CONTA } })
    const loja = await screen.findByRole('combobox', { name: 'Loja' })
    await screen.findByRole('option', { name: 'Loja Centro' })
    fireEvent.change(loja, { target: { value: LOJA } })
    fireEvent.change(screen.getByLabelText(/telefone do cliente/i), { target: { value: '(11) 98765-4321' } })
    fireEvent.change(screen.getByLabelText(/motivo/i), { target: { value: 'pedido do titular' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anonimizar cliente' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Anonimizar' }))
    expect(await screen.findByText(/2 endereço\(s\) limpo\(s\) e 3 pedido\(s\) mantido\(s\)/)).toBeTruthy()
    const chamada = vi.mocked(fetch).mock.calls.find((c) => String(c[0]).endsWith('/plataforma-lgpd/anonimizar-cliente'))!
    expect(JSON.parse(String((chamada[1] as RequestInit).body))).toEqual({
      loja_alvo_id: LOJA,
      telefone: '(11) 98765-4321',
      motivo: 'pedido do titular',
    })
  })

  it('sem a permissão mostra "Sem permissão"', async () => {
    proibido = true
    montar()
    fireEvent.change(screen.getByLabelText(/buscar a conta/i), { target: { value: 'Marm' } })
    expect(await screen.findByText('Sem permissão', undefined, { timeout: 4000 })).toBeTruthy()
  })
})
