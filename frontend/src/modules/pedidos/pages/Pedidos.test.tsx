// Cida r4-001: pedido novo chega pelo realtime e a tela avisa, em qualquer aba (inclusive "Novo").
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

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
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import Pedidos from './Pedidos'

const L1 = '11111111-1111-4111-8111-111111111111'
const P = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const LOJAS = [{ id: L1, nome: 'Marmitaria da Cida', logo_url: null, cores: { primaria: '#b4532a' } }]

function card(n: number, status: string, cliente: string, origem = 'whatsapp') {
  return {
    id: P(n), codigo: `261215-00${n}`, status, origem, modalidade: 'entrega', total_centavos: 2200, qtd_itens: 1,
    cliente_nome: cliente, cliente_suspeito: false, cliente_suspeito_motivo: null, problema_motivo: null, motoboy_nome: null, corrida_id: null, ordem_parada: null, zona_id: null,
    forma_pagamento: 'dinheiro', troco_para_centavos: null, observacao: null, endereco_resumo: null, agendado_para: null,
    sinal_centavos: 0, pago_online: false, situacao_pagamento: 'quitado', falta_receber_centavos: 0, troco_centavos: null, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false, itens: [{ quantidade: 1, nome: 'Marmita', opcoes: [], observacao: null }], fora_da_area: false,
    criado_em: new Date().toISOString(), destinos: [],
  }
}

describe('Pedidos: aviso de pedido novo', () => {
  let enviarSse: (t: string) => void = () => undefined
  let streamAberto = false
  let cards: Array<ReturnType<typeof card>> = []
  let urlsPedidos: string[] = []
  let grade: string[] = ['pedidos:ver']

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })

  beforeEach(() => {
    localStorage.clear()
    streamAberto = false
    urlsPedidos = []
    grade = ['pedidos:ver']
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/realtime/stream')) {
          const enc = new TextEncoder()
          const body = new ReadableStream<Uint8Array>({
            start(c) {
              enviarSse = (t) => c.enqueue(enc.encode(t))
              streamAberto = true
            },
          })
          return new Response(body, { status: 200 })
        }
        if (url.endsWith('/v1/lojas')) return new Response(JSON.stringify(LOJAS), { status: 200 })
        if (url.endsWith('/v1/acessos/minhas')) return new Response(JSON.stringify({ por_loja: { [L1]: grade } }), { status: 200 })
        if (url.includes('/v1/pedidos')) {
          urlsPedidos.push(url)
          const origemFiltro = new URL(url).searchParams.get('origem')
          const col = (st: string) => ({
            itens: cards.filter((c) => c.status === st && (origemFiltro == null || c.origem === origemFiltro)),
            proximoCursor: null,
          })
          return new Response(
            JSON.stringify({ colunas: { novo: col('novo'), em_preparo: col('em_preparo'), pronto: col('pronto'), saiu_entrega: col('saiu_entrega'), entregue: col('entregue'), problema: col('problema'), cancelado: col('cancelado') } }),
            { status: 200 },
          )
        }
        return new Response('{}', { status: 404 })
      }),
    )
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
              <RealtimeProvider urlBase="http://api.test">
                <MemoryRouter>
                  <Pedidos />
                </MemoryRouter>
              </RealtimeProvider>
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
  }

  const chegar = async (n: number) => {
    const payload = JSON.stringify({ pedido_id: P(n), loja_id: L1, status: 'novo' })
    await act(async () => {
      enviarSse(`id: ${n}\nevent: pedido.atualizado\ndata: ${payload}\n\n`)
    })
  }

  it('sem a permissão pedidos:ver não chama GET /v1/pedidos (evita o 403 do financeiro)', async () => {
    grade = ['caixa:ver']
    montar()
    await waitFor(() => expect(streamAberto).toBe(true))
    await new Promise((r) => setTimeout(r, 300))
    expect(urlsPedidos).toEqual([])
  })

  it('avisa com o nome do cliente mesmo com a aba "Novo" aberta', async () => {
    cards = [card(1, 'novo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    await waitFor(() => expect(streamAberto).toBe(true))
    cards = [card(1, 'novo', 'Ana'), card(2, 'novo', 'Dona Lourdes')]
    await chegar(2)
    expect(await screen.findByText('Chegou um pedido novo de Dona Lourdes.')).toBeTruthy()
  })

  it('avisa e marca a aba "Novo" quando a dona está em outra aba', async () => {
    cards = [card(1, 'em_preparo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    await waitFor(() => expect(streamAberto).toBe(true))
    cards = [card(1, 'em_preparo', 'Ana'), card(2, 'novo', 'Seu Jorge')]
    await chegar(2)
    expect(await screen.findByText('Chegou um pedido novo de Seu Jorge.')).toBeTruthy()
  })

  it('não avisa de novo o pedido que já estava na tela', async () => {
    cards = [card(1, 'novo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    await chegar(1)
    await act(async () => undefined)
    expect(screen.queryByText(/Chegou um pedido novo/)).toBeNull()
  })

  it('o selo diz "Ao vivo" só com o canal aberto; se a conexão cai, diz "Reconectando"', async () => {
    cards = [card(1, 'novo', 'Ana')]
    let cair: () => void = () => undefined
    const base = globalThis.fetch as unknown as (url: string) => Promise<Response>
    let aberturas = 0
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (!url.endsWith('/realtime/stream')) return base(url)
      aberturas += 1
      // Depois da queda, o canal não volta: a tela tem de continuar avisando.
      if (aberturas > 1) return new Response('{}', { status: 503 })
      return new Response(new ReadableStream<Uint8Array>({ start(c) { cair = () => c.close() } }), { status: 200 })
    }))
    montar()
    await screen.findByText('261215-001')
    expect(await screen.findByText('Ao vivo')).toBeTruthy()
    expect(screen.queryByText('Reconectando')).toBeNull()
    await act(async () => cair())
    expect(await screen.findByText('Reconectando')).toBeTruthy()
    expect(screen.queryByText('Ao vivo')).toBeNull()
  })

  it('abas do quadro: setas, Home e End trocam de coluna e só a aba ativa fica no Tab', async () => {
    cards = [card(1, 'novo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    const abas = screen.getAllByRole('tab')
    const ativa = () => abas.findIndex((a) => a.getAttribute('aria-selected') === 'true')
    expect(abas.map((a) => a.tabIndex)).toEqual(abas.map((_, i) => (i === 0 ? 0 : -1)))
    const teclar = (key: string) => fireEvent.keyDown(abas[ativa()]!, { key })
    teclar('ArrowRight')
    expect(ativa()).toBe(1)
    expect(document.activeElement).toBe(abas[1])
    expect(abas[1]!.tabIndex).toBe(0)
    expect(abas[0]!.tabIndex).toBe(-1)
    teclar('End')
    expect(ativa()).toBe(abas.length - 1)
    teclar('ArrowRight')
    expect(ativa()).toBe(0)
    teclar('ArrowLeft')
    expect(ativa()).toBe(abas.length - 1)
    teclar('Home')
    expect(ativa()).toBe(0)
    expect(document.activeElement).toBe(abas[0])
  })

  it('botão Novo pedido existe (a tela montou inteira)', async () => {
    grade = ['pedidos:ver', 'pedidos:gerir']
    cards = []
    montar()
    expect(await screen.findAllByRole('button', { name: /Novo pedido/ })).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /Novo pedido/ })[0]!)
  })

  it('cartão mostra a origem e o filtro "iFood" pede só os pedidos do iFood', async () => {
    cards = [card(1, 'novo', 'Ana', 'whatsapp'), card(2, 'novo', 'Beto', 'ifood'), card(3, 'novo', 'Caio', 'outro')]
    montar()
    await screen.findByText('261215-001')
    expect(screen.getAllByText('iFood').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Outra plataforma').length).toBeGreaterThan(1)

    const grupo = screen.getByRole('radiogroup', { name: 'Origem' })
    fireEvent.click(within(grupo).getByRole('radio', { name: 'iFood' }))
    await waitFor(() => expect(screen.queryByText('261215-001')).toBeNull())
    expect(await screen.findByText('261215-002')).toBeTruthy()
    expect(screen.queryByText('261215-003')).toBeNull()
    expect(urlsPedidos.some((u) => u.includes('origem=ifood'))).toBe(true)
  })

  it('no celular a linha de filtros quebra em vez de cortar "Toda origem" (joana-r12-003)', async () => {
    cards = [card(1, 'novo', 'Ana')]
    montar()
    await screen.findByText('261215-001')
    const filtros = screen.getByTestId('filtros-quadro')
    expect(filtros.className).toContain('flex-wrap')
    expect(filtros.className).not.toContain('overflow-x-auto')
    expect(within(screen.getByRole('radiogroup', { name: 'Origem' })).getByRole('radio', { name: 'Toda origem' })).toBeTruthy()
  })

  it('voltar um pedido entregue: o servidor pede confirmação e a tela explica o efeito', async () => {
    grade = ['pedidos:ver', 'pedidos:gerir']
    const entregue = { ...card(1, 'entregue', 'Ana'), destinos: ['novo', 'em_preparo', 'pronto', 'problema'] } as unknown as ReturnType<typeof card>
    cards = [entregue]
    const posts: unknown[] = []
    const base = globalThis.fetch as unknown as (url: string, init?: RequestInit) => Promise<Response>
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.includes('/status')) {
        const corpo = JSON.parse(String(init.body)) as { confirmar_voltar_entregue?: boolean }
        posts.push(corpo)
        if (!corpo.confirmar_voltar_entregue) {
          return new Response(
            JSON.stringify({ error: { code: 'confirmar_voltar_entregue', message: 'O pedido 261215-001 já foi entregue. Voltar tira o pedido do caixa do dia.' } }),
            { status: 422, headers: { 'content-type': 'application/json' } },
          )
        }
        return new Response(JSON.stringify({ message: 'ok' }), { status: 500 })
      }
      return base(url, init)
    }))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Mover pedido 261215-001' }))
    const dlg = await screen.findByText(/Para onde vai o pedido/)
    fireEvent.click(within(dlg.closest('dialog') as HTMLElement).getByText('Pronto'))
    expect(await screen.findByText(/Voltar tira o pedido do caixa do dia/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar o pedido' }))
    await waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]).toMatchObject({ para: 'pronto', confirmar_voltar_entregue: true })
  })

  it('Entregue pede a forma num toque, com a informada marcada, e envia a escolhida', async () => {
    grade = ['pedidos:ver', 'pedidos:gerir']
    const pronto = {
      ...card(1, 'em_preparo', 'Ana'), destinos: ['pronto', 'entregue', 'problema'], forma_pagamento: 'pix', situacao_pagamento: 'a_receber',
    } as unknown as ReturnType<typeof card>
    cards = [pronto]
    const posts: unknown[] = []
    const base = globalThis.fetch as unknown as (url: string, init?: RequestInit) => Promise<Response>
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.includes('/status')) {
        posts.push(JSON.parse(String(init.body)))
        return new Response(JSON.stringify({ message: 'ok' }), { status: 500 })
      }
      return base(url, init)
    }))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Mover pedido 261215-001' }))
    const dlg = await screen.findByText(/Para onde vai o pedido/)
    fireEvent.click(within(dlg.closest('dialog') as HTMLElement).getByText('Entregue'))
    expect(await screen.findByText('Como o cliente pagou?')).toBeTruthy()
    expect(posts).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Pix (informada)' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Fiado' }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ para: 'entregue', forma_pagamento: 'fiado' })
  })

  it('cargo sem pedidos:gerir não vê Cancelar nem Marcar como problema', async () => {
    cards = [{ ...card(1, 'novo', 'Ana'), destinos: ['em_preparo', 'problema'] } as unknown as ReturnType<typeof card>]
    montar()
    await screen.findByRole('article', { name: 'Pedido 261215-001' })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancelar 261215-001' })).toBeNull())
    expect(screen.queryByRole('button', { name: 'Marcar 261215-001 como problema' })).toBeNull()
  })

  it('pedido cancelado mostra o selo Cancelado no quadro', async () => {
    cards = [{ ...card(1, 'cancelado', 'Ana'), problema_motivo: 'Cliente desistiu' } as unknown as ReturnType<typeof card>]
    montar()
    const art = await screen.findByRole('article', { name: 'Pedido 261215-001' })
    expect(within(art).getAllByText('Cancelado').length).toBeGreaterThan(0)
  })

  it('Cancelar pede o motivo e envia o cancelamento ao servidor', async () => {
    grade = ['pedidos:ver', 'pedidos:gerir']
    const novo = { ...card(1, 'novo', 'Ana'), destinos: ['em_preparo', 'problema'] } as unknown as ReturnType<typeof card>
    cards = [novo]
    const posts: unknown[] = []
    const base = globalThis.fetch as unknown as (url: string, init?: RequestInit) => Promise<Response>
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.includes('/status')) {
        posts.push(JSON.parse(String(init.body)))
        return new Response(JSON.stringify({ message: 'ok' }), { status: 500 })
      }
      return base(url, init)
    }))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar 261215-001' }))
    const confirmar = await screen.findByRole('button', { name: 'Cancelar pedido' })
    expect((confirmar as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Motivo do cancelamento'), { target: { value: 'Cliente desistiu' } })
    fireEvent.click(confirmar)
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ para: 'cancelado', motivo: 'Cliente desistiu' })
  })

  it('pedido cancelado não conta como Problema no topo nem na aba (joana-r10-004)', async () => {
    cards = [
      { ...card(1, 'problema', 'Ana'), problema_motivo: 'Veio errado' } as unknown as ReturnType<typeof card>,
      { ...card(2, 'cancelado', 'Bia'), problema_motivo: 'Desistiu' } as unknown as ReturnType<typeof card>,
    ]
    montar()
    await screen.findByRole('article', { name: 'Pedido 261215-001' })
    const resumo = screen.getByLabelText('Resumo do dia') as HTMLElement
    const valorDe = (rotulo: string) => within(resumo).getByText(rotulo).parentElement?.textContent
    await waitFor(() => expect(valorDe('Cancelados')).toContain('1'))
    expect(valorDe('Problemas')).toContain('1')
    expect(valorDe('Problemas')).not.toContain('2')
  })

  it('a aba e a coluna Problema listam só o problema; o cancelado fica em Cancelados (joana-r11-002)', async () => {
    cards = [
      { ...card(1, 'problema', 'Ana'), problema_motivo: 'Veio errado' } as unknown as ReturnType<typeof card>,
      { ...card(2, 'cancelado', 'Bia'), problema_motivo: 'Desistiu' } as unknown as ReturnType<typeof card>,
    ]
    montar()
    await screen.findByRole('article', { name: 'Pedido 261215-001' })
    const aba = screen.getByRole('tab', { name: /Problema/ })
    expect(aba.textContent).toContain('1')
    expect(aba.textContent).not.toContain('2')
    const coluna = screen.getByRole('region', { name: 'Problema' })
    const lista = within(coluna).getByText(/Cancelados \(1\)/).closest('details') as HTMLElement
    expect(within(lista).getByRole('article', { name: 'Pedido 261215-002', hidden: true })).toBeTruthy()
    expect(lista.contains(within(coluna).getByRole('article', { name: 'Pedido 261215-001' }))).toBe(false)
  })

  it('cargo sem pedidos:gerir não vê Novo pedido nem Mover (joana-r11-003)', async () => {
    cards = [{ ...card(1, 'novo', 'Ana'), destinos: ['em_preparo', 'problema'] } as unknown as ReturnType<typeof card>]
    montar()
    await screen.findByRole('article', { name: 'Pedido 261215-001' })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mover pedido 261215-001' })).toBeNull())
    expect(screen.queryByRole('button', { name: /Novo pedido/ })).toBeNull()
  })

  it('cargo com pedidos:gerir vê Novo pedido e Mover (joana-r11-003)', async () => {
    grade = ['pedidos:ver', 'pedidos:gerir']
    cards = [{ ...card(1, 'novo', 'Ana'), destinos: ['em_preparo', 'problema'] } as unknown as ReturnType<typeof card>]
    montar()
    expect(await screen.findByRole('button', { name: 'Mover pedido 261215-001' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Novo pedido/ })).toBeTruthy()
  })

  // Arrasta o cartão para a coluna e devolve os corpos enviados à api. `aoPostar` decide a resposta.
  async function arrastar(coluna: string, aoPostar: () => Promise<Response>) {
    grade = ['pedidos:ver', 'pedidos:gerir']
    cards = [{ ...card(1, 'novo', 'Ana'), destinos: ['em_preparo', 'pronto', 'entregue', 'problema', 'cancelado'] } as unknown as ReturnType<typeof card>]
    const posts: unknown[] = []
    const base = globalThis.fetch as unknown as (url: string, init?: RequestInit) => Promise<Response>
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== 'POST' || !url.includes('/status')) return base(url, init)
      posts.push(JSON.parse(String(init.body)))
      return aoPostar()
    }))
    montar()
    const dataTransfer = { setData: () => undefined, effectAllowed: '', dropEffect: '' }
    const cartao = await screen.findByRole('article', { name: 'Pedido 261215-001' })
    const alvo = document.getElementById(`coluna-${coluna}`) as HTMLElement
    fireEvent.dragStart(cartao, { dataTransfer })
    fireEvent.dragOver(alvo, { dataTransfer })
    fireEvent.drop(alvo, { dataTransfer })
    return { posts, alvo }
  }

  it('arrastar pula etapas: o cartão muda de coluna antes de a api responder e volta se ela recusa', async () => {
    let responder: (r: Response) => void = () => undefined
    const { posts, alvo } = await arrastar('pronto', () => new Promise((r) => { responder = r }))
    expect(await within(alvo).findByText('261215-001')).toBeTruthy()
    await waitFor(() => expect(posts).toEqual([{ para: 'pronto' }]))
    await act(async () => {
      responder(new Response(JSON.stringify({ error: { code: 'status_alterado', message: 'O pedido mudou de status, atualize a tela' } }), { status: 409 }))
    })
    expect(await screen.findByText(/O pedido mudou de status/)).toBeTruthy()
    await waitFor(() => expect(within(document.getElementById('coluna-novo') as HTMLElement).getByText('261215-001')).toBeTruthy())
  })

  it('soltar em "Saiu para entrega" sem motoboy explica o que falta, sem chamar a api', async () => {
    const { posts } = await arrastar('saiu_entrega', async () => new Response('{}', { status: 500 }))
    expect(await screen.findByText(/Falta escolher quem entrega o pedido 261215-001/)).toBeTruthy()
    expect(posts).toHaveLength(0)
  })
})
