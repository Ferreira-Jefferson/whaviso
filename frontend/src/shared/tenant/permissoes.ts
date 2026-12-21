// Permissão da loja ativa para esconder o que o servidor nega com 403. Única leitura da grade
// (GET /acessos/minhas, raiz de cache 'lojas'): o evento `acesso.alterado` a refaz na hora.
// As chaves e os endpoints vêm do mapa gerado da api (shared/permissoes): chave que a api não
// conhece não compila. O servidor decide cada ação; isto só impede a tela de oferecer o que ele recusa.
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import { chaveDoEndpoint, type ChavePermissao, type EndpointComPermissao } from '@/shared/permissoes'
import { useTenant } from './context'

const MinhasPermissoesSaida = z.object({ por_loja: z.record(z.string(), z.array(z.string())) })

/** Todas as permissões da loja ativa, de uma vez. `undefined` enquanto a grade não chega. */
export function usePermissoesDaLojaAtiva(): ReadonlySet<string> | undefined {
  const { lojaAtiva } = useTenant()
  const { data } = useQuery({
    queryKey: ['lojas', 'minhas-permissoes'],
    enabled: lojaAtiva != null,
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof MinhasPermissoesSaida>>('/acessos/minhas', { schema: MinhasPermissoesSaida, signal }),
    select: (d) => d.por_loja,
  })
  if (!data || !lojaAtiva) return undefined
  return new Set(data[lojaAtiva.id] ?? [])
}

/**
 * A loja ativa libera esta permissão? `undefined` enquanto a grade não chega: a tela não libera
 * nada, mas também não avisa "sem permissão" antes de saber.
 */
export function usePermissaoNaLojaAtiva(permissao: ChavePermissao): boolean | undefined {
  const { lojaAtiva } = useTenant()
  const { data } = useQuery({
    queryKey: ['lojas', 'minhas-permissoes'],
    enabled: lojaAtiva != null,
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof MinhasPermissoesSaida>>('/acessos/minhas', { schema: MinhasPermissoesSaida, signal }),
    select: (d) => d.por_loja,
  })
  if (!data || !lojaAtiva) return undefined
  return (data[lojaAtiva.id] ?? []).includes(permissao)
}

/** Igual a `usePermissaoNaLojaAtiva`, mas `false` enquanto a grade carrega: o botão só aparece depois da resposta. */
export function usePodeNaLojaAtiva(permissao: ChavePermissao): boolean {
  return usePermissaoNaLojaAtiva(permissao) ?? false
}

/** O cargo pode chamar este endpoint? A chave sai do mapa gerado, sem digitar a chave à mão. */
export function usePodeEndpoint(endpoint: EndpointComPermissao): boolean {
  return usePodeNaLojaAtiva(chaveDoEndpoint(endpoint))
}

/** Tri-state do endpoint: `undefined` enquanto a grade carrega. */
export function usePermissaoDoEndpoint(endpoint: EndpointComPermissao): boolean | undefined {
  return usePermissaoNaLojaAtiva(chaveDoEndpoint(endpoint))
}
