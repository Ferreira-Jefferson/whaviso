// diego-r9-003: despachar sem número conectado (ou com motoboy sem telefone) funciona, mas o dono vê na hora
// que o motoboy não foi avisado no WhatsApp, com o motivo e o caminho para o link do motoboy.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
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
import { motivoSemAviso, textoSemAviso } from '../estados'
import Despacho from './Despacho'

const L1 = '11111111-1111-4111-8111-111111111111'
const PEDIDO = '33333333-3333-4333-8333-333333333333'
const MOTOBOY = '44444444-4444-4444-8444-444444444444'
const LOJAS = [{ id: L1, nome: 'Doces da Patrícia', logo_url: null, cores: { primaria: '#b4532a' } }]

const PRONTO = {
  pedido_id: PEDIDO, loja_id: L1, loja_nome: 'Doces da Patrícia', codigo: '261215-001', status: 'pronto',
  total_centavos: 7500, zona_id: null, zona_nome: null, valor_motoboy_centavos: 0, fora_da_area: false,
  taxa_entrega_centavos: 800, forma_pagamento: 'pix', troco_para_centavos: null, fiado: false, origem: 'whatsapp',
  cliente_nome: 'Mariana', motoboy_id: MOTOBOY, motoboy_nome: 'Diego', por_aplicativo: false, agendado_para: null, sinal_centavos: 0, pago_online: false, situacao_pagamento: 'quitado', falta_receber_centavos: 0, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false, sugestao_fora_da_area: null,
  endereco: { resumo: 'Rua A, 10', bairro: 'Centro', lat: null, lng: null }, criado_em: '2026-12-15T15:00:00.000Z',
}

describe('estados: aviso ao motoboy que não saiu', () => {
  it('lê o motivo só quando a api manda um valor conhecido', () => {
    expect(motivoSemAviso({ aviso_motoboy_sem_envio: 'sem_numero' })).toBe('sem_numero')
    expect(motivoSemAviso({ aviso_motoboy_sem_envio: 'sem_telefone' })).toBe('sem_telefone')
    expect(motivoSemAviso({})).toBeNull()
    expect(motivoSemAviso(null)).toBeNull()
    expect(motivoSemAviso({ aviso_motoboy_sem_envio: 'outro' })).toBeNull()
  })

  it('o texto diz o motivo e manda o link à mão', () => {
    expect(textoSemAviso('sem_numero')).toContain('a loja não tem número de WhatsApp conectado')
    expect(textoSemAviso('sem_telefone')).toContain('o motoboy não tem telefone cadastrado')
    expect(textoSemAviso('sem_numero')).toContain('Mande o link do motoboy')
  })
})

describe('Despacho: alerta de aviso ao motoboy', () => {
  let resposta: Record<string, unknown>

  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify(LOJAS), { status: 200 })
      if (init?.method === 'POST') return new Response(JSON.stringify(resposta), { status: 200 })
      if (url.endsWith('/v1/despacho')) {
        return new Response(JSON.stringify({
          pedidos_prontos: [PRONTO], retiradas_prontas: [], pedidos_na_rua: [], corridas: [],
          motoboys: [{ id: MOTOBOY, nome: 'Diego', veiculo: 'moto', corridas_abertas: 0, pedidos_em_aberto: 0 }],
        }), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('style')
  })

  function montar() {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <MemoryRouter>
                <Despacho />
              </MemoryRouter>
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
  }

  it('saída sem número conectado: avisa a dona, com o motivo e o link para Motoboys', async () => {
    resposta = { pedido_id: PEDIDO, motoboy_id: MOTOBOY, motoboy_nome: 'Diego', corrida_id: null, aviso_motoboy_sem_envio: 'sem_numero' }
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Saiu para entrega' }))
    const alerta = await screen.findByText(/a loja não tem número de WhatsApp conectado/)
    expect(alerta.textContent).toContain('o motoboy não recebeu o aviso')
    expect(screen.getByRole('link', { name: 'Abrir Motoboys' }).getAttribute('href')).toBe('/motoboys')
  })

  it('saída com aviso enfileirado: nenhum alerta', async () => {
    resposta = { pedido_id: PEDIDO, motoboy_id: MOTOBOY, motoboy_nome: 'Diego', corrida_id: null }
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Saiu para entrega' }))
    await screen.findByText('Pedido saiu para entrega.')
    expect(screen.queryByText(/não recebeu o aviso/)).toBeNull()
  })

  it('outra ação de despacho tira o aviso antigo da tela (kenji-r15-001)', async () => {
    resposta = { pedido_id: PEDIDO, motoboy_id: MOTOBOY, motoboy_nome: 'Diego', corrida_id: null, aviso_motoboy_sem_envio: 'sem_numero' }
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Saiu para entrega' }))
    await screen.findByText(/a loja não tem número de WhatsApp conectado/)
    resposta = { pedido_id: PEDIDO, motoboy_id: MOTOBOY, motoboy_nome: 'Diego', corrida_id: null }
    fireEvent.click(screen.getByRole('button', { name: 'Saiu para entrega' }))
    await screen.findAllByText('Pedido saiu para entrega.')
    expect(screen.queryByText(/não recebeu o aviso/)).toBeNull()
  })
})

describe('Despacho: um só motoboy livre sai num toque', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify(LOJAS), { status: 200 })
      if (init?.method === 'POST') return new Response(JSON.stringify({ pedido_id: PEDIDO, motoboy_id: MOTOBOY, motoboy_nome: 'Diego', corrida_id: null }), { status: 200 })
      if (url.endsWith('/v1/despacho')) {
        return new Response(JSON.stringify({
          pedidos_prontos: [{ ...PRONTO, motoboy_id: null, motoboy_nome: null }], retiradas_prontas: [], pedidos_na_rua: [], corridas: [],
          motoboys: [{ id: MOTOBOY, nome: 'Diego', veiculo: 'moto', corridas_abertas: 0, pedidos_em_aberto: 0 }],
        }), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('style')
  })

  it('atribui e manda sair com um clique, nessa ordem', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider><ToastProvider><TenantProvider><MemoryRouter><Despacho /></MemoryRouter></TenantProvider></ToastProvider></AuthProvider>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Saiu com Diego' }))
    await screen.findAllByText('Pedido saiu para entrega.')
    const posts = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls
      .filter((c) => (c[1] as RequestInit | undefined)?.method === 'POST')
      .map((c) => String(c[0]).replace(/^.*\/v1/, ''))
    expect(posts).toEqual([`/despacho/pedidos/${PEDIDO}/motoboy`, `/despacho/pedidos/${PEDIDO}/sair`])
  })
})
