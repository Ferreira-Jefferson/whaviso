// Sonda de operador da plataforma, isolada em arquivo proprio para ser reusada pelos guards e
// pelos menus sem quebrar o fast-refresh (um arquivo que exporta componentes nao deve tambem
// exportar hook/constante, regra react-refresh/only-export-components).
import { useQuery } from '@tanstack/react-query'
import { useSessao } from '@/shared/auth'
import { ApiError, apiClient } from '@/shared/api_client'

/**
 * Sonda se o usuario logado e operador da plataforma. Usa o endpoint leve de identidade
 * do operador, gated so pelo vinculo ativo (fato, nao permissao editavel): desligar `painel:ver` na
 * grade de acessos nao expulsa ninguem do console. 403/401/404 = nao e operador; erro transitorio
 * propaga para o guard tratar.
 */
export function useEhOperador() {
  const { status, userId } = useSessao()
  // Quem nao e operador recebe 403 aqui (ruido no console e na rede). A resposta "nao" fica
  // lembrada na aba (sessionStorage, por usuario) e evita repetir a chamada a cada recarga.
  const chaveMemo = userId ? `whaviso:nao-operador:${userId}` : null
  return useQuery({
    queryKey: ['operador', 'eu', userId],
    enabled: status === 'logado' && userId != null,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (chaveMemo && lembraNaoOperador(chaveMemo)) return false
      try {
        const eu = await apiClient.get<{ operador: boolean }>('/plataforma-painel/eu', { semLoja: true, signal })
        if (!eu.operador && chaveMemo) lembrarNaoOperador(chaveMemo)
        return eu.operador === true
      } catch (e) {
        if (e instanceof ApiError && (e.isForbidden || e.isUnauthorized || e.isNotFound)) {
          if (chaveMemo && e.isForbidden) lembrarNaoOperador(chaveMemo)
          return false
        }
        throw e
      }
    },
  })
}

/**
 * Permissoes do cargo do operador no console (grade viva, vinda de GET /plataforma-painel/eu).
 * O menu esconde o que a api negaria. `null` = ainda carregando ou sem resposta: o menu mostra tudo
 * e a api segue como a barreira real (mesma regra do menu da loja).
 */
export function usePermissoesOperador(): ReadonlySet<string> | null {
  const { status, userId } = useSessao()
  const { data } = useQuery({
    queryKey: ['operador', 'permissoes', userId],
    enabled: status === 'logado' && userId != null,
    staleTime: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const eu = await apiClient.get<{ operador: boolean; permissoes?: string[] }>('/plataforma-painel/eu', { semLoja: true, signal })
      return eu.operador && eu.permissoes ? new Set(eu.permissoes) : null
    },
  })
  return data ?? null
}

function lembraNaoOperador(chave: string): boolean {
  try {
    return sessionStorage.getItem(chave) === '1'
  } catch {
    return false
  }
}

function lembrarNaoOperador(chave: string): void {
  try {
    sessionStorage.setItem(chave, '1')
  } catch {
    // storage indisponivel: so repete a chamada.
  }
}
