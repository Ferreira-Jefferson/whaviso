// Camada de dados do fluxo de LGPD do console. Rotas de plataforma: `semLoja`. Este modulo NUNCA
// importa outro modulo: a busca de conta e loja usa o mesmo contrato gerado, com chamadas proprias.
//   GET  /v1/plataforma-usuarios/contas?busca          acha a conta (so metadado)
//   GET  /v1/plataforma-usuarios/contas/:id            lojas da conta
//   POST /v1/plataforma-lgpd/anonimizar-cliente        { loja_alvo_id, telefone, motivo }
import { useMutation, useQuery } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  PlataformaContaFicha,
  PlataformaContaPagina,
} from '@/shared/contracts/_generated/plataforma_usuarios'
import {
  AnonimizarClienteSaida,
  type AnonimizarClienteEntrada,
} from '@/shared/contracts/_generated/plataforma_lgpd'

export const RAIZ = 'plataforma_lgpd'
const OP = { semLoja: true } as const

/** Busca contas pelo nome (minimo 2 caracteres). */
export function useBuscaContas(busca: string) {
  return useQuery({
    queryKey: [RAIZ, 'contas', busca],
    enabled: busca.length >= 2,
    queryFn: ({ signal }) =>
      apiClient.get<PlataformaContaPagina>('/plataforma-usuarios/contas', {
        query: { busca, limite: 10 },
        schema: PlataformaContaPagina,
        signal,
        ...OP,
      }),
  })
}

export function useLojasDaConta(contaId: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'lojas', contaId],
    enabled: contaId != null,
    queryFn: ({ signal }) =>
      apiClient.get<PlataformaContaFicha>(`/plataforma-usuarios/contas/${contaId}`, {
        schema: PlataformaContaFicha,
        signal,
        ...OP,
      }),
  })
}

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
