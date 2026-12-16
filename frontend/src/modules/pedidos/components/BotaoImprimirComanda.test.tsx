// Cida (pedido_whatsapp): o dono não tinha como imprimir a comanda pela tela. O botão busca a comanda
// em HTML na api (a mesma do motoboy e da cozinha, com "Fiado" no lugar do pagamento) e abre a impressão.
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
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { BotaoImprimirComanda } from './BotaoImprimirComanda'
import { imprimirHtml } from './imprimir_html'

const ID = '22222222-2222-4222-8222-222222222222'
const HTML = '<!doctype html><html><body><div>Pagamento: Fiado (paga depois)</div></body></html>'

function montar(imprimir: (html: string) => void) {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <ToastProvider>
          <BotaoImprimirComanda pedidoId={ID} imprimir={imprimir} />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('BotaoImprimirComanda', () => {
  let urls: string[] = []
  let resposta: () => Response

  beforeEach(() => {
    urls = []
    resposta = () => new Response(JSON.stringify({ formato: 'html', conteudo: HTML }), { status: 200 })
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url)
      return resposta()
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('busca a comanda em HTML do pedido e entrega ao navegador para imprimir', async () => {
    const imprimir = vi.fn()
    montar(imprimir)
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir comanda' }))
    await waitFor(() => expect(imprimir).toHaveBeenCalledWith(HTML))
    expect(urls[0]).toContain(`/v1/pedidos/${ID}/impressao`)
    expect(urls[0]).toContain('formato=html')
    expect(imprimir.mock.calls[0]![0]).toContain('Fiado (paga depois)')
  })

  it('se a api falha, avisa o dono e não tenta imprimir', async () => {
    resposta = () => new Response(JSON.stringify({ error: { code: 'nao_encontrado', message: 'Pedido não encontrado' } }), { status: 404 })
    const imprimir = vi.fn()
    montar(imprimir)
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir comanda' }))
    await waitFor(() => expect(screen.getByText('Pedido não encontrado')).toBeTruthy())
    expect(imprimir).not.toHaveBeenCalled()
    // O botão volta a ficar disponível para nova tentativa.
    expect((screen.getByRole('button', { name: 'Imprimir comanda' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('imprimirHtml monta um quadro oculto com a comanda e o remove depois', () => {
    vi.useFakeTimers()
    try {
      imprimirHtml(HTML)
      const quadro = document.querySelector('iframe[aria-hidden="true"]') as HTMLIFrameElement
      expect(quadro).not.toBeNull()
      expect(quadro.srcdoc).toBe(HTML)
      const imprimir = vi.fn()
      Object.defineProperty(quadro, 'contentWindow', { value: { focus: vi.fn(), print: imprimir } })
      quadro.onload?.(new Event('load'))
      expect(imprimir).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(60_000)
      expect(document.querySelector('iframe[aria-hidden="true"]')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
