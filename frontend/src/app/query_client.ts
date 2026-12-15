import { MutationCache, QueryClient } from '@tanstack/react-query'
import { retryTransitorio } from '@/shared/api_client'

export function criarQueryClient(): QueryClient {
  const qc: QueryClient = new QueryClient({
    // Toda gravação que dá certo pode concluir um passo do onboarding (horário, zona, cardápio,
    // motoboy, número). Reconsulta o guia para a faixa "N de M passos" andar sem recarregar a página.
    mutationCache: new MutationCache({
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
  return qc
}
