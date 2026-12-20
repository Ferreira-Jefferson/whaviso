import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError, retryTransitorio } from '@/shared/api_client'

// Um 403 pode ser o sinal de que o cargo mudou ou de que o acesso à loja saiu. Reconsulta as lojas
// e a grade de permissões (ambas na raiz 'lojas') para o menu e o aviso de acesso acompanharem
// sem F5 (marcos-r14-001). A trava evita uma rajada de reconsultas quando a tela dispara vários 403.
const JANELA_REVALIDACAO_MS = 3_000

function revalidarAcessoNo403(qc: QueryClient, erro: unknown, chave?: readonly unknown[]): void {
  if (!(erro instanceof ApiError) || !erro.isForbidden) return
  // A própria consulta de lojas e de grade pode dar 403 (sem loja ativa): não reconsulta em laço.
  if (chave?.[0] === 'lojas') return
  const agora = Date.now()
  if (agora - ultimaRevalidacao.get(qc)! < JANELA_REVALIDACAO_MS) return
  ultimaRevalidacao.set(qc, agora)
  void qc.invalidateQueries({ queryKey: ['lojas'] })
}
const ultimaRevalidacao = new WeakMap<QueryClient, number>()

export function criarQueryClient(): QueryClient {
  const qc: QueryClient = new QueryClient({
    // Toda gravação que dá certo pode concluir um passo do onboarding (horário, zona, cardápio,
    // motoboy, número). Reconsulta o guia para a faixa "N de M passos" andar sem recarregar a página.
    queryCache: new QueryCache({
      onError: (erro, query) => revalidarAcessoNo403(qc, erro, query.queryKey),
    }),
    mutationCache: new MutationCache({
      onError: (erro) => revalidarAcessoNo403(qc, erro),
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: ['onboarding'] })
      },
    }),
    defaultOptions: {
      queries: {
        // O frescor vem do realtime (invalidacao por evento); staleTime curto cobre o resto.
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        retry: retryTransitorio,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: { retry: false },
    },
  })
  ultimaRevalidacao.set(qc, 0)
  return qc
}
