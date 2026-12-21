// Permissão do cargo do operador no console da plataforma. Uma só leitura da grade viva
// (GET /plataforma-painel/eu), com a mesma chave de cache para menu, guarda de rota e botões.
// As chaves e os endpoints vêm do mapa gerado da api; o servidor segue negando com 403.
import { useQuery } from '@tanstack/react-query'
import { useSessao } from '@/shared/auth'
import { apiClient } from '@/shared/api_client'
import { PERMISSAO_DO_ENDPOINT, type ChavePermissao, type EndpointComPermissao } from './_generated/mapa'

/** Grade do cargo no console. `null` enquanto carrega ou se a consulta falhar: a tela deixa a api decidir. */
export function usePermissoesConsole(): { carregando: boolean; permissoes: ReadonlySet<string> | null } {
  const { status, userId } = useSessao()
  const { data, isPending } = useQuery({
    queryKey: ['operador', 'permissoes', userId],
    enabled: status === 'logado' && userId != null,
    staleTime: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const eu = await apiClient.get<{ operador: boolean; permissoes?: string[] }>('/plataforma-painel/eu', { semLoja: true, signal })
      return eu.operador && eu.permissoes ? new Set(eu.permissoes) : null
    },
  })
  return { carregando: isPending, permissoes: data ?? null }
}

/** O cargo pode esta chave no console? `false` enquanto a grade carrega (o botão só aparece depois). */
export function usePodeNoConsole(chave: ChavePermissao): boolean {
  return usePermissoesConsole().permissoes?.has(chave) ?? false
}

/** O cargo pode chamar este endpoint do console? A chave sai do mapa gerado. */
export function usePodeEndpointConsole(endpoint: EndpointComPermissao): boolean {
  return usePodeNoConsole(PERMISSAO_DO_ENDPOINT[endpoint])
}
