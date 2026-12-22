// Logins do console: sem a permissão não há formulário e a mensagem fala do console (helena-r9-002);
// revogar pede confirmação (helena-r9-003).
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { PainelAcessos } from './PainelAcessos'
import AcessosLogin from '../pages/Acessos'

let permissoes: string[] = []
let linhas: Array<Record<string, unknown>> = []
const chamadas: string[] = []
const consultas: string[] = []
const ACESSO = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'ana@restaurante.com',
  status: 'aprovado',
  origem: 'admin',
  aprovado_em: '2026-12-01T12:00:00.000Z',
  boas_vindas_enviado_em: null,
  observacao: null,
  conta_id: null,
  criado_em: '2026-12-01T12:00:00.000Z',
  atualizado_em: '2026-12-01T12:00:00.000Z',
}

function montar() {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <ToastProvider>
          <PainelAcessos />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('PainelAcessos', () => {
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
    chamadas.length = 0
    consultas.length = 0
    linhas = [ACESSO]
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/plataforma-painel/eu')) {
          return new Response(JSON.stringify({ operador: true, papel: 'x', permissoes }), { status: 200 })
        }
        if (init?.method === 'POST') {
          chamadas.push(url)
          return new Response(JSON.stringify({ ...ACESSO, status: 'revogado' }), { status: 200 })
        }
        consultas.push(url)
        if (permissoes.includes('acessos_login:gerir')) return new Response(JSON.stringify(linhas), { status: 200 })
        return new Response(JSON.stringify({ error: { code: 'forbidden', message: 'Sem permissão' } }), { status: 403 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('sem acessos_login:gerir: sem formulário e sem falar de dono de loja', async () => {
    permissoes = ['painel:ver']
    montar()
    expect(await screen.findByText('Sem permissão')).toBeTruthy()
    expect(screen.getByText(/administrador da operadora/)).toBeTruthy()
    expect(screen.queryByText(/dono da loja/)).toBeNull()
    // A grade do cargo chega depois da sessão: o formulário some quando ela chega.
    await waitFor(() => expect(screen.queryByLabelText('Adicionar e-mail')).toBeNull())
    expect(screen.queryByRole('button', { name: 'Adicionar' })).toBeNull()
  })

  it('revogar abre a confirmação e só revoga ao confirmar', async () => {
    permissoes = ['acessos_login:gerir']
    montar()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Revogar' }))[0]!)
    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Revogar este acesso?')).toBeTruthy()
    expect(chamadas).toHaveLength(0)
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(chamadas).toHaveLength(0)
    fireEvent.click(screen.getAllByRole('button', { name: 'Revogar' })[0]!)
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revogar' }))
    await waitFor(() => expect(chamadas.some((u) => u.endsWith(`/acessos-login/${ACESSO.id}/revogar`))).toBe(true))
  })

  it('convite de equipe mostra o rótulo e não o id da conta (helena-r13-001)', async () => {
    permissoes = ['acessos_login:gerir']
    const uuid = '33333333-3333-4333-8333-333333333333'
    linhas = [
      { ...ACESSO, observacao: `convite:${uuid}` },
      { ...ACESSO, id: '44444444-4444-4444-8444-444444444444', email: 'rev@x.com', status: 'revogado', observacao: `convite_retirado:${uuid}` },
    ]
    montar()
    expect((await screen.findAllByText('Convite de equipe')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Convite retirado').length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toContain(uuid)
    expect(document.body.textContent).not.toContain('convite:')
  })

  it('tentativa de login mostra origem própria e a observação (helena-r11-001)', async () => {
    permissoes = ['acessos_login:gerir']
    linhas = [
      { ...ACESSO, id: '22222222-2222-4222-8222-222222222222', email: 'quem@tentou.com', status: 'pendente', origem: 'admin', tentativa: true, observacao: 'Tentou entrar sem acesso', aprovado_em: null },
      ACESSO,
    ]
    montar()
    expect((await screen.findAllByText('Tentou entrar')).length).toBeGreaterThan(0)
    expect(screen.queryByText('Tentou entrar sem acesso')).toBeNull()
    expect(screen.getAllByText('Manual').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Filtrar por origem')).toBeTruthy()
  })

  it('avisa quando o limite de tentativas por hora é atingido (helena-r12-001)', async () => {
    permissoes = ['acessos_login:gerir']
    const agora = new Date().toISOString()
    linhas = Array.from({ length: 20 }, (_, i) => ({
      ...ACESSO,
      id: `33333333-3333-4333-8333-${String(i).padStart(12, '0')}`,
      email: `t${i}@tentou.com`,
      status: 'pendente',
      tentativa: true,
      observacao: 'Tentou entrar sem acesso',
      aprovado_em: null,
      criado_em: agora,
    }))
    montar()
    expect(await screen.findByText(/Limite de 20 tentativas de login por hora atingido/)).toBeTruthy()
  })

  it('o filtro de origem usa os mesmos nomes da coluna (helena-r12-002)', async () => {
    permissoes = ['acessos_login:gerir']
    linhas = [ACESSO]
    montar()
    await screen.findAllByText('ana@restaurante.com')
    fireEvent.click(screen.getByLabelText('Filtrar por origem'))
    expect(await screen.findByText('Manual e pagamento')).toBeTruthy()
    expect(screen.queryByText('Cadastros e pagamentos')).toBeNull()
  })

  it('a página tem uma aba só das tentativas de primeiro acesso, com os pendentes, e outra dos e-mails liberados', async () => {
    permissoes = ['acessos_login:gerir']
    linhas = [
      { ...ACESSO, id: '22222222-2222-4222-8222-222222222222', email: 'quem@tentou.com', status: 'pendente', tentativa: true, observacao: 'Tentou entrar sem acesso', aprovado_em: null },
    ]
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <AcessosLogin />
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    expect((await screen.findAllByText('quem@tentou.com')).length).toBeGreaterThan(0)
    expect(screen.getByRole('tab', { name: 'Tentativas de primeiro acesso (1)' })).toBeTruthy()
    expect(consultas.some((u) => u.includes('tipo=tentativa') && u.includes('status=pendente'))).toBe(true)
    // Na aba das tentativas não há formulário de cadastro manual nem filtro de origem.
    expect(screen.queryByLabelText('Adicionar e-mail')).toBeNull()
    expect(screen.queryByLabelText('Filtrar por origem')).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: /E-mails liberados/ }))
    expect(await screen.findByLabelText('Adicionar e-mail')).toBeTruthy()
    await waitFor(() => expect(consultas.some((u) => u.includes('tipo=manual'))).toBe(true))
  })
})
