// Tema 5: a tela espelha a permissão da api. Para cada cargo da loja e do console:
// 1. o menu só mostra a rota cujo endpoint o cargo pode chamar (grade padrão que a api gera);
// 2. as telas montadas só mostram o botão cujo endpoint o cargo pode chamar.
// A api segue negando com 403; este teste impede a tela de oferecer o que a api nega.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))
vi.mock('@/shared/tenant/context', () => ({ useTenant: () => ({ lojaAtiva: { id: 'loja-1' } }) }))
vi.mock('@/modules/estoque/api', () => ({
  useInsumos: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
}))
vi.mock('@/modules/estoque/components/InsumoLinha', () => ({ InsumoLinha: () => null }))
vi.mock('@/modules/estoque/components/InsumoDialog', () => ({ InsumoDialog: () => null }))
vi.mock('@/modules/estoque/components/MovimentoDialog', () => ({ MovimentoDialog: () => null }))
vi.mock('@/modules/estoque/components/FichaTecnicaEditor', () => ({ FichaTecnicaEditor: () => null }))
vi.mock('@/modules/estoque/components/ItensEstoque', () => ({ ItensEstoque: () => null }))
vi.mock('@/modules/fiscal/api', () => ({
  useFiscalConfig: () => ({ isSuccess: true, data: { configurada: false } }),
  usePedidosEmissiveis: () => ({ data: [] }),
  useEmitirDocumento: () => ({ mutateAsync: vi.fn() }),
  useEmitirAuto: () => ({ mutateAsync: vi.fn() }),
}))

import Estoque from '@/modules/estoque/pages/Estoque'
import { PedidosEmitir } from '@/modules/fiscal/components/PedidosEmitir'
import { ToastProvider } from '@/shared/ui'
import { PADRAO_DA_LOJA, PADRAO_DO_CONSOLE, PERMISSAO_DO_ENDPOINT, type EndpointComPermissao } from '@/shared/permissoes'
import { criarQueryClient } from './query_client'
import { chaveDaRota, PERMISSAO_DONO, podeVerRota, ROTAS } from './rotas'
import { chaveDoItemConsole, NAV_OPERADOR } from './rotas_console'

const CARGOS_LOJA = Object.keys(PADRAO_DA_LOJA) as Array<keyof typeof PADRAO_DA_LOJA>
const CARGOS_CONSOLE = Object.keys(PADRAO_DO_CONSOLE) as Array<keyof typeof PADRAO_DO_CONSOLE>

/** Botão ou aba da tela e o endpoint que ele chama. */
interface Controle {
  tela: string
  rotulo: string | RegExp
  papel: 'button' | 'radio'
  endpoint: EndpointComPermissao
  montar: () => ReactElement
}

const CONTROLES: Controle[] = [
  { tela: 'Estoque', rotulo: 'Itens', papel: 'radio', endpoint: 'GET /estoque-itens', montar: () => <Estoque /> },
  {
    tela: 'Documentos fiscais (sem emissor)',
    rotulo: 'Ir para o Emissor',
    papel: 'button',
    endpoint: 'PATCH /fiscal/config',
    montar: () => <PedidosEmitir aoConfigurar={() => undefined} />,
  },
]

function montarComGrade(grade: readonly string[], el: ReactElement) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/acessos/minhas')) {
        return new Response(JSON.stringify({ por_loja: { 'loja-1': grade } }), { status: 200 })
      }
      return new Response('[]', { status: 200 })
    }),
  )
  return render(
    <QueryClientProvider client={criarQueryClient()}>
      <ToastProvider>{el}</ToastProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('mapa gerado: cada rota e cada item do console tem chave que a api conhece', () => {
  it('toda rota guardada resolve uma chave do mapa', () => {
    const chaves = new Set(Object.values(PERMISSAO_DO_ENDPOINT))
    for (const r of ROTAS) {
      const chave = chaveDaRota(r)
      if (chave && chave !== PERMISSAO_DONO) expect(chaves.has(chave as never), `${r.caminho}: ${chave}`).toBe(true)
    }
  })

  it('todo item do menu do console resolve uma chave do mapa', () => {
    const chaves = new Set(Object.values(PERMISSAO_DO_ENDPOINT))
    for (const i of NAV_OPERADOR) expect(chaves.has(chaveDoItemConsole(i) as never), i.caminho).toBe(true)
  })
})

describe.each(CARGOS_LOJA)('cargo da loja: %s', (cargo) => {
  const grade = PADRAO_DA_LOJA[cargo] as readonly string[]

  it('o menu mostra só a rota cujo endpoint o cargo pode chamar', () => {
    const concedida = new Set(grade)
    for (const r of ROTAS) {
      const chave = chaveDaRota(r)
      if (!chave || r.permissaoQualquer) continue
      expect(podeVerRota(r, concedida), `${cargo} em ${r.caminho} (${chave})`).toBe(concedida.has(chave))
    }
  })

  it.each(CONTROLES)('$tela: o botão $rotulo só aparece se o cargo pode $endpoint', async (c) => {
    montarComGrade(grade, c.montar())
    const permitido = grade.includes(PERMISSAO_DO_ENDPOINT[c.endpoint])
    // O controle aparece depois que a grade chega: espera a grade e confere os dois lados.
    if (permitido) {
      await waitFor(() => expect(screen.queryByRole(c.papel, { name: c.rotulo })).not.toBeNull())
    } else {
      await new Promise((r) => setTimeout(r, 50))
      expect(screen.queryByRole(c.papel, { name: c.rotulo })).toBeNull()
    }
  })
})

describe.each(CARGOS_CONSOLE)('cargo do console: %s', (cargo) => {
  it('o menu do console mostra só o item cujo endpoint o cargo pode chamar', () => {
    const grade = new Set(PADRAO_DO_CONSOLE[cargo] as readonly string[])
    const visiveis = NAV_OPERADOR.filter((i) => grade.has(chaveDoItemConsole(i))).map((i) => i.caminho)
    for (const i of NAV_OPERADOR) expect(visiveis.includes(i.caminho)).toBe(grade.has(PERMISSAO_DO_ENDPOINT[i.endpoint]))
  })
})
