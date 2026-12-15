// Cida r4 (P3): "Novo pedido" abre em Entrega quando a loja entrega (ou na última escolha),
// e o aviso de troco menor que o total aparece ao digitar.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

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
import { PedidoNovoDialog } from './PedidoNovoDialog'

const L1 = '11111111-1111-4111-8111-111111111111'
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const LOJAS = [{ id: L1, nome: 'Marmitaria da Cida', logo_url: null, cores: { primaria: '#b4532a' } }]
const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200 })
const AGORA = '2026-12-15T12:00:00.000Z'

const ZONA = {
  id: U(5), nome: 'Centro', tipo: 'bairro', bairro: 'Centro', area: null, taxa_cliente_centavos: 500, valor_motoboy_centavos: 300,
  pedido_minimo_centavos: null, frete_gratis_acima_centavos: null, ativo: true, pedidos_em_aberto: 0, criado_em: AGORA, atualizado_em: AGORA,
}
const CARDAPIO = {
  gerado_em: AGORA,
  categorias: [
    {
      id: U(1), nome: 'Marmitas', descricao: null, programacao: null, ativo: true, ordem: 1, grupos: [], disponivel_agora: true,
      itens: [
        {
          id: U(2), categoria_id: U(1), nome: 'Marmita', descricao: null, preco_centavos: 2200, imagem_url: null, sugerivel: false,
          programacao: null, ativo: true, esgotado_ate: null, ordem: 1, disponivel: true, excecoes: [], pedivel: true, grupos: [],
        },
      ],
    },
  ],
}

describe('PedidoNovoDialog', () => {
  let zonas: unknown[] = []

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
    zonas = [ZONA]
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/v1/lojas')) return json(LOJAS)
        if (url.includes('/v1/clientes?')) {
          return json({ itens: [{ id: U(3), nome: 'Ana', telefone_mascarado: '(11) *****-1234', pedidos_total: 1, ultima_atividade: AGORA }], proximoCursor: null })
        }
        if (url.includes('/enderecos')) return json({ itens: [] })
        if (url.includes('/cardapio/publico-resolvido')) return json(CARDAPIO)
        if (url.endsWith('/v1/zonas')) return json({ itens: zonas })
        if (url.includes('/disponibilidade/agendamento')) return json({ antecedencia_min_horas: 0, sinal_percentual: 0 })
        return new Response('{}', { status: 404 })
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('style')
  })

  async function abrirNoFormulario() {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <PedidoNovoDialog aberto aoFechar={() => undefined} />
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    fireEvent.change(await screen.findByPlaceholderText(/Ex\.: Maria/), { target: { value: 'Ana' } })
    fireEvent.click(await screen.findByRole('button', { name: /Ana/ }))
    await screen.findByRole('radiogroup', { name: 'Entrega ou retirada' })
  }

  const marcado = (nome: string) => screen.getByRole('radio', { name: nome }).getAttribute('aria-checked')

  it('abre em Entrega quando a loja tem zona de entrega', async () => {
    await abrirNoFormulario()
    await waitFor(() => expect(marcado('Entrega')).toBe('true'))
  })

  it('abre em Retirada quando a loja não tem zona de entrega', async () => {
    zonas = []
    await abrirNoFormulario()
    await new Promise((r) => setTimeout(r, 100))
    expect(marcado('Retirada')).toBe('true')
  })

  it('"Lançar pedido" fica num rodapé fixo, sempre à vista no celular (cida-r2)', async () => {
    await abrirNoFormulario()
    const rodape = screen.getByTestId('rodape-lancar')
    expect(rodape.className).toContain('sticky')
    expect(rodape.className).toContain('bottom-0')
    expect(rodape.contains(screen.getByRole('button', { name: 'Lançar pedido' }))).toBe(true)
    expect(rodape.textContent).toContain('Total:')
  })

  it('lembra a última escolha da dona', async () => {
    localStorage.setItem('whaviso:pedido-manual:modalidade', 'retirada')
    await abrirNoFormulario()
    await new Promise((r) => setTimeout(r, 100))
    expect(marcado('Retirada')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Entrega' }))
    expect(localStorage.getItem('whaviso:pedido-manual:modalidade')).toBe('entrega')
  })

  it('avisa ao digitar um troco menor que o total', async () => {
    zonas = []
    await abrirNoFormulario()
    await screen.findByRole('option', { name: /Marmita/ })
    fireEvent.change(screen.getByRole('combobox', { name: 'Item' }), { target: { value: U(2) } })
    const troco = await screen.findByLabelText('Troco para')
    fireEvent.change(troco, { target: { value: '10' } })
    expect(await screen.findByText(/O troco é para menos que o total do pedido/)).toBeTruthy()
    fireEvent.change(troco, { target: { value: '50' } })
    await waitFor(() => expect(screen.queryByText(/O troco é para menos que o total/)).toBeNull())
  })

  it('Adicionar item não cria segunda linha vazia (cida-r5)', async () => {
    zonas = []
    await abrirNoFormulario()
    await screen.findByRole('option', { name: /Marmita/ })
    fireEvent.click(screen.getByRole('button', { name: /Adicionar item/ }))
    expect(screen.getAllByRole('combobox', { name: 'Item' })).toHaveLength(1)
    fireEvent.change(screen.getByRole('combobox', { name: 'Item' }), { target: { value: U(2) } })
    fireEvent.click(screen.getByRole('button', { name: /Adicionar item/ }))
    expect(screen.getAllByRole('combobox', { name: 'Item' })).toHaveLength(2)
  })
})
