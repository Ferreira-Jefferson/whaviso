// Trocar a chave Pix é do dono (kenji-r4-002): a gerente vê a chave mascarada e o aviso, sem o
// formulário. O servidor continua sendo a autoridade (403); a tela não oferece o que a api nega.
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
vi.mock('@/shared/tenant/context', () => ({ useTenant: () => ({ lojaAtiva: { id: 'loja-1' } }) }))
vi.mock('@/shared/tenant', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/tenant')>()),
  useTenant: () => ({ lojaAtiva: { id: 'loja-1' } }),
  useLojaAtiva: () => ({ id: 'loja-1', nome: 'Loja 1' }),
}))

import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { PixConfig } from './PixConfig'

const PIX = {
  loja_id: '22222222-2222-4222-8222-222222222222',
  tipo: 'aleatoria',
  ultimos4: '0000',
  titular: 'Loja do Kenji',
  cidade: 'São Paulo',
  atualizado_em: '2026-12-01T12:00:00.000Z',
}

function stubApi(permissoes: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/v1/acessos/minhas')) {
        return new Response(JSON.stringify({ por_loja: { 'loja-1': permissoes } }), { status: 200 })
      }
      if (url.includes('/v1/pagamentos/pix')) return new Response(JSON.stringify({ pix: PIX }), { status: 200 })
      return new Response('{}', { status: 404 })
    }),
  )
}

function renderizar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>
        <PixConfig />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Chave Pix: trocar é do dono', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('gerente vê a chave e o aviso, sem o formulário "Trocar a chave"', async () => {
    stubApi(['pagamentos:ver', 'pagamentos:gerir'])
    renderizar()
    await screen.findByText('Loja do Kenji')
    await waitFor(() => expect(screen.getByText('Só o dono troca a chave')).toBeTruthy())
    expect(screen.queryByText('Trocar a chave')).toBeNull()
    expect(screen.queryByRole('button', { name: /Salvar chave/ })).toBeNull()
  })

  it('dono vê o formulário "Trocar a chave", sem o aviso', async () => {
    stubApi(['pagamentos:ver', 'pagamentos:gerir', 'pagamentos:pix_trocar'])
    renderizar()
    await screen.findByText('Trocar a chave')
    expect(screen.getByRole('button', { name: /Salvar chave/ })).toBeTruthy()
    expect(screen.queryByText('Só o dono troca a chave')).toBeNull()
  })

  it('diz que a chave vale só para a loja ativa e mostra o nome dela (kenji-r6-002)', async () => {
    stubApi(['pagamentos:ver', 'pagamentos:gerir', 'pagamentos:pix_trocar'])
    renderizar()
    await screen.findByText('Trocar a chave')
    const aviso = screen.getByText(/A chave Pix vale só para/)
    expect(aviso.textContent).toContain('Loja 1')
    expect(aviso.textContent).toMatch(/Cada loja tem a sua chave/)
  })
})

describe('Chave Pix: remover (patricia-l7-apagar-pix)', () => {
  beforeEach(() => {
    localStorage.clear()
    // jsdom não implementa <dialog>.showModal/close.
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
  })

  /** Api com estado: o DELETE zera a chave e o GET seguinte devolve pix null. */
  function stubComRemocao(permissoes: string[]) {
    let pix: typeof PIX | null = PIX
    const chamadas: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes('/v1/acessos/minhas')) {
          return new Response(JSON.stringify({ por_loja: { 'loja-1': permissoes } }), { status: 200 })
        }
        if (url.includes('/v1/pagamentos/pix')) {
          chamadas.push(init?.method ?? 'GET')
          if (init?.method === 'DELETE') pix = null
          return new Response(JSON.stringify({ pix }), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      }),
    )
    return chamadas
  }

  it('gerente não vê o botão Remover chave Pix', async () => {
    stubComRemocao(['pagamentos:ver', 'pagamentos:gerir'])
    renderizar()
    await screen.findByText('Loja do Kenji')
    await waitFor(() => expect(screen.getByText('Só o dono troca a chave')).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Remover chave Pix/ })).toBeNull()
  })

  it('o dono confirma o efeito e a chave some; a tela passa a oferecer cadastrar outra', async () => {
    const chamadas = stubComRemocao(['pagamentos:ver', 'pagamentos:gerir', 'pagamentos:pix_trocar'])
    renderizar()
    await screen.findByText('Loja do Kenji')
    fireEvent.click(await screen.findByRole('button', { name: /Remover chave Pix/ }))
    const aviso = await screen.findByText(/não gera cobrança Pix e o atendente não oferece Pix ao cliente\. Os pedidos/)
    expect(aviso.textContent).toMatch(/cadastrar outra chave/)
    // Nada foi removido antes de confirmar.
    expect(chamadas).not.toContain('DELETE')
    fireEvent.click(screen.getByRole('button', { name: 'Remover chave' }))
    await screen.findByText('Sem chave')
    expect(chamadas).toContain('DELETE')
    expect(screen.queryByText('Loja do Kenji')).toBeNull()
    expect(screen.getByText('Cadastrar a chave')).toBeTruthy()
  })

  it('Voltar no diálogo não remove nada', async () => {
    const chamadas = stubComRemocao(['pagamentos:ver', 'pagamentos:gerir', 'pagamentos:pix_trocar'])
    renderizar()
    await screen.findByText('Loja do Kenji')
    fireEvent.click(await screen.findByRole('button', { name: /Remover chave Pix/ }))
    await screen.findByText(/não gera cobrança Pix e o atendente não oferece Pix ao cliente\. Os pedidos/)
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(chamadas).not.toContain('DELETE')
    expect(screen.getByText('Loja do Kenji')).toBeTruthy()
  })
})

describe('Chave Pix: o tipo sai do texto (chave-pix)', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function stubComEnvio() {
    const envios: Array<Record<string, unknown>> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes('/v1/acessos/minhas')) {
          return new Response(JSON.stringify({ por_loja: { 'loja-1': ['pagamentos:ver', 'pagamentos:gerir', 'pagamentos:pix_trocar'] } }), { status: 200 })
        }
        if (url.includes('/v1/pagamentos/pix')) {
          if (init?.method === 'PUT' || init?.method === 'POST') {
            envios.push(JSON.parse(String(init.body)) as Record<string, unknown>)
            return new Response(JSON.stringify({ pix: PIX }), { status: 200 })
          }
          return new Response(JSON.stringify({ pix: null }), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      }),
    )
    return envios
  }

  it('não pede o tipo: o formulário tem um campo só para a chave', async () => {
    stubComEnvio()
    renderizar()
    await screen.findByText('Cadastrar a chave')
    expect(screen.queryByLabelText('Tipo da chave Pix')).toBeNull()
  })

  it('e-mail é reconhecido e enviado com tipo email', async () => {
    const envios = stubComEnvio()
    renderizar()
    await screen.findByText('Cadastrar a chave')
    fireEvent.change(screen.getByLabelText('Chave Pix'), { target: { value: 'loja@exemplo.com' } })
    expect(screen.getByText(/Reconhecida como E-mail/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText(/Titular/, { selector: 'input' }), { target: { value: 'Loja do Kenji' } })
    fireEvent.click(screen.getByRole('button', { name: /Salvar chave/ }))
    await waitFor(() => expect(envios).toHaveLength(1))
    expect(envios[0]).toMatchObject({ tipo: 'email', chave: 'loja@exemplo.com' })
  })

  it('celular de 11 dígitos vai como telefone com +55, sem perguntar', async () => {
    const envios = stubComEnvio()
    renderizar()
    await screen.findByText('Cadastrar a chave')
    fireEvent.change(screen.getByLabelText('Chave Pix'), { target: { value: '11999998888' } })
    fireEvent.change(screen.getByLabelText(/Titular/, { selector: 'input' }), { target: { value: 'Loja do Kenji' } })
    fireEvent.click(screen.getByRole('button', { name: /Salvar chave/ }))
    await waitFor(() => expect(envios).toHaveLength(1))
    expect(envios[0]).toMatchObject({ tipo: 'telefone', chave: '+5511999998888' })
  })

  it('11 dígitos com CPF válido perguntam CPF ou celular e não enviam sem resposta', async () => {
    const envios = stubComEnvio()
    renderizar()
    await screen.findByText('Cadastrar a chave')
    fireEvent.change(screen.getByLabelText('Chave Pix'), { target: { value: '52998224725' } })
    fireEvent.change(screen.getByLabelText(/Titular/, { selector: 'input' }), { target: { value: 'Loja do Kenji' } })
    fireEvent.click(screen.getByRole('button', { name: /Salvar chave/ }))
    expect(await screen.findByText('Diga se esta chave é CPF ou celular.')).toBeTruthy()
    expect(envios).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'CPF' }))
    fireEvent.click(screen.getByRole('button', { name: /Salvar chave/ }))
    await waitFor(() => expect(envios).toHaveLength(1))
    expect(envios[0]).toMatchObject({ tipo: 'cpf', chave: '52998224725' })
  })

  it('texto que não parece chave nenhuma recebe um aviso e não envia', async () => {
    const envios = stubComEnvio()
    renderizar()
    await screen.findByText('Cadastrar a chave')
    fireEvent.change(screen.getByLabelText('Chave Pix'), { target: { value: '12345' } })
    fireEvent.change(screen.getByLabelText(/Titular/, { selector: 'input' }), { target: { value: 'Loja do Kenji' } })
    fireEvent.click(screen.getByRole('button', { name: /Salvar chave/ }))
    expect(await screen.findByText(/Não reconheci esta chave/)).toBeTruthy()
    expect(envios).toHaveLength(0)
  })
})
