// Verificação V4 (fase 1 das personas): a tela de entrada com o Google, no tamanho de celular.
// O login real do Google não existe no teste: o `window.google` é falso. Prova o que o app faz com o
// token: entrega o id_token ao Supabase com o nonce certo, avisa quando falha e não oferece outro
// caminho de entrada (sem e-mail nem senha). A sessão e a loja ativa depois do token têm o teste da api
// (backend/apps/api/test/gerente_visao.test.ts) e o AuthProvider.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const signInWithGoogleIdToken = vi.fn()
vi.mock('@/shared/supabase', () => ({
  signInWithGoogleIdToken: (...a: unknown[]) => signInWithGoogleIdToken(...a),
  getSession: async () => null,
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => null,
  renovarSessao: async () => null,
  signOut: async () => undefined,
}))

type Callback = (r: { credential: string }) => Promise<void>
interface Inicio {
  client_id: string
  nonce?: string
  callback: Callback
}

const iniciados: Inicio[] = []
const botoes: { largura?: number }[] = []

function falsearGoogle() {
  window.google = {
    accounts: {
      id: {
        initialize: (c) => iniciados.push(c as Inicio),
        renderButton: (_el, o) => botoes.push({ largura: o.width }),
      },
    },
  }
}

async function montarEntrar() {
  // O GIS é um singleton por página no módulo: cada teste começa com o módulo limpo.
  vi.resetModules()
  const { default: Entrar } = await import('./Entrar')
  render(<Entrar />)
}

async function sha256Hex(texto: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('')
}

describe('Entrar (celular, login com o Google)', () => {
  // A primeira importação da tela compila o módulo e passa do tempo padrão de 5 s numa máquina carregada.
  beforeAll(async () => {
    await import('./Entrar')
  }, 60_000)

  beforeEach(() => {
    iniciados.length = 0
    botoes.length = 0
    signInWithGoogleIdToken.mockReset()
    sessionStorage.clear()
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'cliente-teste.apps.googleusercontent.com')
    falsearGoogle()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
    delete window.google
  })

  it('mostra o título, o botão Continuar com Google e nenhum campo de e-mail ou senha', async () => {
    await montarEntrar()
    expect(screen.getByRole('heading', { name: 'Entrar no Whaviso' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Continuar com Google/ })).toBeTruthy()
    expect(document.querySelector('input')).toBeNull()
  })

  it('cabe na tela do celular: coluna única, largura máxima de 28rem e botão de largura cheia', async () => {
    await montarEntrar()
    const principal = document.querySelector('main')!
    expect(principal.className).toContain('max-w-md')
    expect(principal.className).toContain('min-h-dvh')
    expect(principal.className).toMatch(/px-4/)
    const botao = screen.getByRole('button', { name: /Continuar com Google/ })
    expect(botao.className).toContain('w-full')
    // O botão do Google por cima cobre o botão do app e não passa de 400 px.
    await waitFor(() => expect(botoes.length).toBeGreaterThan(0))
    expect(botoes[0]!.largura).toBeLessThanOrEqual(400)
  })

  it('entrega o id_token ao Supabase com o nonce cru; o Google recebe só o hash', async () => {
    signInWithGoogleIdToken.mockResolvedValue({ error: null })
    await montarEntrar()
    await waitFor(() => expect(iniciados).toHaveLength(1))
    const inicio = iniciados[0]!
    expect(inicio.client_id).toBe('cliente-teste.apps.googleusercontent.com')
    await inicio.callback({ credential: 'id-token-da-pessoa' })
    expect(signInWithGoogleIdToken).toHaveBeenCalledTimes(1)
    const [token, nonceCru] = signInWithGoogleIdToken.mock.calls[0] as [string, string]
    expect(token).toBe('id-token-da-pessoa')
    expect(nonceCru).not.toBe(inicio.nonce)
    expect(await sha256Hex(nonceCru)).toBe(inicio.nonce)
  })

  it('o Supabase recusa o token: a tela avisa em português, sem mostrar o erro técnico', async () => {
    signInWithGoogleIdToken.mockResolvedValue({ error: { message: 'Nonces mismatch', status: 400 } })
    await montarEntrar()
    await waitFor(() => expect(iniciados).toHaveLength(1))
    await iniciados[0]!.callback({ credential: 'x' })
    expect(await screen.findByText('Não foi possível concluir. Tente novamente em instantes.')).toBeTruthy()
    expect(screen.queryByText(/Nonces/)).toBeNull()
  })

  it('sem o id do cliente Google configurado, avisa em vez de ficar mudo', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
    await montarEntrar()
    expect(await screen.findByText('Login com Google indisponível (configuração ausente).')).toBeTruthy()
    expect(iniciados).toHaveLength(0)
  })

  it('quem vem barrado do painel vê o motivo: pagamento pendente ou acesso não permitido', async () => {
    sessionStorage.setItem('whaviso:acesso-barrado', 'pendente')
    await montarEntrar()
    expect(await screen.findByText(/Seu pagamento ainda não foi aprovado/, {}, { timeout: 30000 })).toBeTruthy()
  })
})
