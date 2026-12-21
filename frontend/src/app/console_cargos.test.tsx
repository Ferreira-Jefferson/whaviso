// Tema 5, console da plataforma: para cada cargo do operador, a tela mostra só o que a grade dele dá.
// A api falsa nega com 403 o que a grade padrão do cargo (mapa gerado) não libera, como a api real.
// Cobre os pontos do console da Helena: menu e URL (faturas, Planos), botões Novo usuário e Adicionar
// à equipe, formulários de Logins e LGPD, e a Cobrança sem abas.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { ToastProvider } from '@/shared/ui'
import { PADRAO_DO_CONSOLE, PERMISSAO_DO_ENDPOINT, type EndpointComPermissao } from '@/shared/permissoes'
import { PainelAcessos } from '@/modules/acessos_login/components/PainelAcessos'
import Lgpd from '@/modules/plataforma_lgpd/pages/Lgpd'
import Cobranca from '@/modules/plataforma_cobranca/pages/Cobranca'
import { PainelContas } from '@/modules/plataforma_usuarios/components/PainelContas'
import { PainelEquipe } from '@/modules/plataforma_usuarios/components/PainelEquipe'
import { criarQueryClient } from './query_client'
import { RotaConsoleGuardada } from './RotaConsoleGuardada'
import { chaveDoItemConsole, NAV_OPERADOR } from './rotas_console'

const CARGOS = Object.keys(PADRAO_DO_CONSOLE) as Array<keyof typeof PADRAO_DO_CONSOLE>

/** Fica no ar enquanto o teste roda: a grade do cargo em prova. */
let grade: readonly string[] = []

const NEGADO = () => new Response(JSON.stringify({ error: { code: 'forbidden', message: 'Sem permissão' } }), { status: 403 })
const VAZIO = () => new Response(JSON.stringify({ itens: [], proximoCursor: null }), { status: 200 })

/** Chave que a api exige para a URL; `null` quando a tela em prova não a consulta. */
function chaveDaUrl(url: string, metodo: string): string | null {
  const rotas: Array<[string, EndpointComPermissao]> = [
    ['/plataforma-usuarios/operadores', 'GET /plataforma-usuarios/operadores'],
    ['/plataforma-usuarios/contas', 'GET /plataforma-usuarios/contas'],
    ['/acessos-login', 'GET /acessos-login'],
    ['/plataforma-cobranca/assinaturas', 'GET /plataforma-cobranca/faturas'],
  ]
  if (metodo !== 'GET') return null
  const achada = rotas.find(([trecho]) => url.includes(trecho))
  return achada ? PERMISSAO_DO_ENDPOINT[achada[1]] : null
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

function montar(el: ReactElement) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/plataforma-painel/eu')) {
        return new Response(JSON.stringify({ operador: true, papel: 'x', permissoes: grade }), { status: 200 })
      }
      const chave = chaveDaUrl(url, init?.method ?? 'GET')
      if (chave && !grade.includes(chave)) return NEGADO()
      return VAZIO()
    }),
  )
  return render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <MemoryRouter>
          <ToastProvider>{el}</ToastProvider>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

/** Espera a grade chegar e confere o lado certo do controle. */
async function confereControle(permitido: boolean, achar: () => HTMLElement | null) {
  if (permitido) {
    await waitFor(() => expect(achar()).not.toBeNull(), { timeout: 4000 })
  } else {
    await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(0))
    await new Promise((r) => setTimeout(r, 250))
    expect(achar()).toBeNull()
  }
}

describe.each(CARGOS)('console, cargo %s', (cargo) => {
  const concedida = PADRAO_DO_CONSOLE[cargo] as readonly string[]
  const tem = (endpoint: EndpointComPermissao) => concedida.includes(PERMISSAO_DO_ENDPOINT[endpoint])

  it.each(NAV_OPERADOR.map((i) => i.caminho))('a rota %s abre só com a chave do item (menu e URL batem)', async (caminho) => {
    grade = concedida
    const item = NAV_OPERADOR.find((i) => i.caminho === caminho)!
    montar(
      <RotaConsoleGuardada caminho={caminho}>
        <p>Conteúdo da tela</p>
      </RotaConsoleGuardada>,
    )
    if (concedida.includes(chaveDoItemConsole(item))) {
      expect(await screen.findByText('Conteúdo da tela')).toBeTruthy()
    } else {
      expect(await screen.findByText('Sem permissão')).toBeTruthy()
      expect(screen.queryByText('Conteúdo da tela')).toBeNull()
    }
  })

  it('o botão Novo usuário só aparece com usuarios_plataforma:criar', async () => {
    grade = concedida
    montar(<PainelContas />)
    await confereControle(tem('POST /plataforma-usuarios/usuarios'), () => screen.queryByRole('button', { name: /novo usuário/i }))
  })

  it('o botão Adicionar à equipe só aparece com equipe:gerir', async () => {
    grade = concedida
    montar(<PainelEquipe />)
    await confereControle(tem('POST /plataforma-usuarios/operadores'), () => screen.queryByRole('button', { name: /adicionar à equipe/i }))
  })

  it('o formulário de Logins só aparece com acessos_login:gerir', async () => {
    grade = concedida
    montar(<PainelAcessos />)
    await confereControle(tem('POST /acessos-login'), () => screen.queryByLabelText('Adicionar e-mail'))
  })

  it('o formulário de LGPD só aparece com lgpd:anonimizar', async () => {
    grade = concedida
    montar(<Lgpd />)
    await confereControle(tem('POST /plataforma-lgpd/anonimizar-cliente'), () => screen.queryByLabelText(/telefone do cliente/i))
  })

  it('a Cobrança mostra as abas com cobranca:ver e só o aviso sem ela', async () => {
    grade = concedida
    montar(<Cobranca />)
    if (tem('GET /plataforma-cobranca/faturas')) {
      expect(await screen.findByRole('tablist')).toBeTruthy()
      expect(screen.queryByText('Sem permissão')).toBeNull()
    } else {
      expect(await screen.findByText('Sem permissão')).toBeTruthy()
      expect(screen.queryByRole('tablist')).toBeNull()
    }
  })
})
