// Camada de dados do modulo clientes: chamadas a `api` REST + hooks TanStack Query.
// Estado de servidor 100% via React Query; dados so pelo api_client (nunca supabase.from).
// Este modulo NUNCA importa outro modulo. Raiz de cache ['clientes'].
//
// Mapa REAL do backend (backend/apps/api/src/modules/clientes/routes.ts):
//   GET   /v1/clientes            ✔ lista paginada por cursor { itens, proximoCursor } (query: q, cursor, limite)
//   GET   /v1/clientes/:id        ✔ detalhe { nome, telefone_mascarado, enderecos, resumo_pedidos }
//   PATCH /v1/clientes/:id        ✔ edita { nome?, documento? } -> ClienteSaida (documento null apaga)
// PII: a lista e a ficha trazem o telefone MASCARADO (telefone_mascarado). Quem pode ligar
// (dono/gerente, permissao dados_sensiveis:revelar) toca em "Mostrar número": a tela chama
// POST /:id/telefone/revelar (auditado, no-store) e guarda o número só no componente.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import {
  ClienteDetalheSaida,
  ClienteListaItem,
  ClienteListaSaida,
  ClienteSaida,
  TelefoneRevelarSaida,
} from '@/shared/contracts/_generated/clientes'

export const RAIZ = 'clientes'

export type ClienteItem = z.infer<typeof ClienteListaItem>
export type ClienteDetalhe = z.infer<typeof ClienteDetalheSaida>
export type Cliente = z.infer<typeof ClienteSaida>
type ClienteLista = z.infer<typeof ClienteListaSaida>

const LIMITE = 20

/** GET /v1/clientes: lista paginada por cursor. `q` vazio lista todos (busca por nome/telefone). */
export function useClientes(q: string) {
  const termo = q.trim()
  return useInfiniteQuery({
    queryKey: [RAIZ, 'lista', termo],
    queryFn: ({ pageParam, signal }) =>
      apiClient.get<ClienteLista>('/clientes', {
        query: { q: termo || undefined, cursor: pageParam || undefined, limite: LIMITE },
        schema: ClienteListaSaida,
        signal,
      }),
    initialPageParam: '' as string,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
  })
}

/** GET /v1/clientes/:id: detalhe (so quando ha um id selecionado). */
export function useClienteDetalhe(id: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'detalhe', id],
    enabled: id != null,
    queryFn: ({ signal }) =>
      apiClient.get<ClienteDetalhe>(`/clientes/${id}`, { schema: ClienteDetalheSaida, signal }),
  })
}

/** POST /v1/clientes/:id/telefone/revelar: telefone em claro. Sem cache: o valor não passa pelo React Query. */
export async function revelarTelefoneCliente(id: string): Promise<string> {
  const r = await apiClient.post<z.infer<typeof TelefoneRevelarSaida>>(`/clientes/${id}/telefone/revelar`, {
    schema: TelefoneRevelarSaida,
  })
  return r.telefone
}

/** PATCH /v1/clientes/:id: edita o nome, o CPF/CNPJ da nota (null apaga) e a marca de cliente suspeito. Invalida lista e detalhe. */
export function useAtualizarCliente() {
  const qc = useQueryClient()
  return useMutation<Cliente, Error, { id: string; nome?: string; documento?: string | null; suspeito?: boolean; suspeito_motivo?: string | null }>({
    mutationFn: ({ id, ...corpo }) =>
      apiClient.patch<Cliente>(`/clientes/${id}`, { body: corpo, schema: ClienteSaida }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}
