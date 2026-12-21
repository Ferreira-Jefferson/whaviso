// Camada de dados do fluxo de LGPD do console. Rota de plataforma: `semLoja`.
//   POST /v1/plataforma-lgpd/anonimizar-cliente        { telefone, motivo }
// A api anonimiza o titular em todas as lojas onde o telefone existe.
import { useMutation, useQuery } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  AnonimizarClienteSaida,
  type AnonimizarClienteEntrada,
} from '@/shared/contracts/_generated/plataforma_lgpd'

export const RAIZ = 'plataforma_lgpd'
const OP = { semLoja: true } as const

export function useAnonimizarCliente() {
  return useMutation<AnonimizarClienteSaida, Error, AnonimizarClienteEntrada>({
    mutationFn: (body) =>
      apiClient.post<AnonimizarClienteSaida>('/plataforma-lgpd/anonimizar-cliente', {
        body,
        schema: AnonimizarClienteSaida,
        ...OP,
      }),
  })
}

/**
 * Permissões do cargo do operador (GET /plataforma-painel/eu). Serve só para a tela não abrir o que
 * a api negaria; a api segue como a barreira real. `carregando` enquanto busca; `permissoes` é null
 * se a consulta falhar (a tela então deixa a api decidir).
 */
export function usePermissoesDoOperador(): { carregando: boolean; permissoes: ReadonlySet<string> | null } {
  const { data, isPending } = useQuery({
    queryKey: [RAIZ, 'permissoes-operador'],
    staleTime: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const eu = await apiClient.get<{ operador: boolean; permissoes?: string[] }>('/plataforma-painel/eu', { signal, ...OP })
      return new Set(eu.operador && eu.permissoes ? eu.permissoes : [])
    },
  })
  return { carregando: isPending, permissoes: data ?? null }
}
