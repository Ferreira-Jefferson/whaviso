// Camada de dados do modulo despacho: painel de despacho (pedidos prontos, corridas abertas,
// motoboys com carga) e as acoes manuais de atribuir motoboy e montar/sequenciar a corrida.
// Estado de servidor via TanStack Query; dados so pelo api_client. Raiz de cache ['despacho'].
// A loja vem do header x-loja-id, nunca do corpo. Dinheiro em centavos.
//
// Mapa REAL do backend (backend/apps/api/src/modules/despacho, prefixo /v1/despacho):
//   GET  /despacho                                painel { pedidos_prontos, retiradas_prontas, pedidos_na_rua, corridas, motoboys }
//   POST /despacho/pedidos/:id/motoboy            { motoboy_id }  atribui motoboy ao pedido
//   POST /despacho/pedidos/:id/sair               pedido pronto COM motoboy (ou { por_aplicativo: true }) sai para entrega
//   POST /despacho/pedidos/:id/retirado           retirada pronta: cliente retirou (entregue)
//   POST /despacho/corridas                       { motoboy_id?, pedido_ids? }  -> CorridaSaida (201)
//   POST /despacho/corridas/:id/pedidos           { pedido_ids }  adiciona pedidos
//   POST /despacho/corridas/:id/pedidos/:pedidoId/remover
//   PUT  /despacho/corridas/:id/ordem             { pedido_ids }  lista COMPLETA na nova ordem
//   POST /despacho/corridas/:id/motoboy           { motoboy_id }
//   POST /despacho/corridas/:id/despachar|concluir|cancelar
// Despachar a corrida, sair e retirado levam o pedido pronto adiante; o resto so mexe em motoboy, corrida e ordem.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import type { FormaNaEntrega } from '@/shared/ui'
import {
  CorridaSaida,
  DespachoPainelSaida,
  type CorridaSaida as CorridaDto,
  type DespachoPainelSaida as PainelDto,
  type MotoboyCargaSaida,
  type ParadaSaida,
  type PedidoProntoSaida,
} from '@/shared/contracts/_generated/despacho'

export const RAIZ = 'despacho'

export type Painel = PainelDto
export type Corrida = CorridaDto
export type Parada = ParadaSaida
export type PedidoPronto = PedidoProntoSaida
export type MotoboyCarga = MotoboyCargaSaida

/** GET /v1/despacho: o SSE (pedido.atualizado) invalida a raiz; o intervalo e so rede de seguranca. */
export function useDespachoPainel() {
  return useQuery({
    queryKey: [RAIZ, 'painel'],
    refetchInterval: 120_000,
    queryFn: ({ signal }) => apiClient.get<Painel>('/despacho', { schema: DespachoPainelSaida, signal }),
  })
}

function useInvalidar() {
  const qc = useQueryClient()
  return () => void qc.invalidateQueries({ queryKey: [RAIZ] })
}

/** POST /v1/despacho/pedidos/:id/motoboy: atribuicao individual (sem corrida). */
export function useAtribuirMotoboy() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { pedidoId: string; motoboyId: string }>({
    mutationFn: ({ pedidoId, motoboyId }) =>
      apiClient.post<unknown>(`/despacho/pedidos/${pedidoId}/motoboy`, { body: { motoboy_id: motoboyId } }),
    onSuccess: invalidar,
  })
}

/** POST /v1/despacho/pedidos/:id/sair: pedido pronto com motoboy atribuido sai para entrega. */
export function useSairPedido() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { pedidoId: string; confirmarForaDaArea?: boolean; porAplicativo?: boolean }>({
    mutationFn: ({ pedidoId, confirmarForaDaArea, porAplicativo }) => {
      const body = {
        ...(confirmarForaDaArea ? { confirmar_fora_da_area: true } : {}),
        ...(porAplicativo ? { por_aplicativo: true } : {}),
      }
      return apiClient.post<unknown>(
        `/despacho/pedidos/${pedidoId}/sair`,
        Object.keys(body).length > 0 ? { body } : undefined,
      )
    },
    onSuccess: invalidar,
  })
}

/** POST /v1/despacho/pedidos/:id/retirado: retirada pronta, o cliente buscou. */
export function useMarcarRetirado() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { pedidoId: string; forma?: FormaNaEntrega }>({
    mutationFn: ({ pedidoId, forma }) =>
      apiClient.post<unknown>(`/despacho/pedidos/${pedidoId}/retirado`, forma ? { body: { forma_pagamento: forma } } : undefined),
    onSuccess: invalidar,
  })
}

/** POST /v1/pedidos/:id/status {para:'entregue'}: a mesma transição que o quadro de Pedidos usa, para fechar o pedido que está na rua. */
export function useMarcarEntregue() {
  const qc = useQueryClient()
  return useMutation<unknown, Error, { pedidoId: string; forma?: FormaNaEntrega }>({
    mutationFn: ({ pedidoId, forma }) =>
      apiClient.post<unknown>(`/pedidos/${pedidoId}/status`, { body: { para: 'entregue', ...(forma ? { forma_pagamento: forma } : {}) } }),
    onSettled: () => {
      // O pedido sai de "Na rua" aqui e muda de coluna em Pedidos, no Caixa e no painel.
      void qc.invalidateQueries({ queryKey: [RAIZ] })
      void qc.invalidateQueries({ queryKey: ['pedidos'] })
    },
  })
}

/** POST /v1/despacho/corridas: nasce em `montando`, opcionalmente com motoboy e pedidos (ordem = parada). */
export function useCriarCorrida() {
  const invalidar = useInvalidar()
  return useMutation<Corrida, Error, { motoboyId?: string; pedidoIds?: string[] }>({
    mutationFn: ({ motoboyId, pedidoIds }) =>
      apiClient.post<Corrida>('/despacho/corridas', {
        body: {
          ...(motoboyId ? { motoboy_id: motoboyId } : {}),
          ...(pedidoIds && pedidoIds.length > 0 ? { pedido_ids: pedidoIds } : {}),
        },
        schema: CorridaSaida,
      }),
    onSuccess: invalidar,
  })
}

/** POST /v1/despacho/corridas/:id/pedidos. */
export function useAdicionarPedidos() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { corridaId: string; pedidoIds: string[] }>({
    mutationFn: ({ corridaId, pedidoIds }) =>
      apiClient.post<unknown>(`/despacho/corridas/${corridaId}/pedidos`, { body: { pedido_ids: pedidoIds } }),
    onSuccess: invalidar,
  })
}

/** POST /v1/despacho/corridas/:id/pedidos/:pedidoId/remover. */
export function useRemoverPedidoDaCorrida() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { corridaId: string; pedidoId: string }>({
    mutationFn: ({ corridaId, pedidoId }) =>
      apiClient.post<unknown>(`/despacho/corridas/${corridaId}/pedidos/${pedidoId}/remover`),
    onSuccess: invalidar,
  })
}

/** PUT /v1/despacho/corridas/:id/ordem: lista COMPLETA dos pedidos na nova ordem de parada. */
export function useReordenarParadas() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { corridaId: string; pedidoIds: string[] }>({
    mutationFn: ({ corridaId, pedidoIds }) =>
      apiClient.put<unknown>(`/despacho/corridas/${corridaId}/ordem`, { body: { pedido_ids: pedidoIds } }),
    onSuccess: invalidar,
  })
}

/** POST /v1/despacho/corridas/:id/motoboy: define/troca o motoboy de toda a corrida. */
export function useTrocarMotoboyDaCorrida() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { corridaId: string; motoboyId: string }>({
    mutationFn: ({ corridaId, motoboyId }) =>
      apiClient.post<unknown>(`/despacho/corridas/${corridaId}/motoboy`, { body: { motoboy_id: motoboyId } }),
    onSuccess: invalidar,
  })
}

/** PUT /v1/despacho/modo: o dono escolhe uma fila por loja ou a esteira única. */
export function useDefinirModo() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { modo: 'por_loja' | 'esteira_unica' }>({
    mutationFn: ({ modo }) => apiClient.put<unknown>('/despacho/modo', { body: { modo } }),
    onSuccess: invalidar,
  })
}

/** PUT /v1/despacho/pedidos/:id/entrega: taxa e valor do motoboy de uma entrega fora da área. */
export function useAjustarEntrega() {
  const invalidar = useInvalidar()
  return useMutation<unknown, Error, { pedidoId: string; taxaCentavos: number; valorMotoboyCentavos: number }>({
    mutationFn: ({ pedidoId, taxaCentavos, valorMotoboyCentavos }) =>
      apiClient.put<unknown>(`/despacho/pedidos/${pedidoId}/entrega`, {
        body: { taxa_entrega_centavos: taxaCentavos, valor_motoboy_centavos: valorMotoboyCentavos },
      }),
    onSuccess: invalidar,
  })
}

export type AcaoCorrida = 'despachar' | 'concluir' | 'cancelar'

/** POST /v1/despacho/corridas/:id/despachar|concluir|cancelar. */
export function useAcaoCorrida() {
  const invalidar = useInvalidar()
  return useMutation<
    unknown, Error,
    { corridaId: string; acao: AcaoCorrida; confirmarForaDaArea?: boolean; formas?: Record<string, FormaNaEntrega> }
  >({
    mutationFn: ({ corridaId, acao, confirmarForaDaArea, formas }) =>
      apiClient.post<unknown>(
        `/despacho/corridas/${corridaId}/${acao}`,
        confirmarForaDaArea ? { body: { confirmar_fora_da_area: true } }
          : formas && Object.keys(formas).length > 0 ? { body: { formas } } : undefined,
      ),
    onSuccess: invalidar,
  })
}

/**
 * Motoboys que atendem TODAS as lojas dadas. Na esteira única o painel traz os motoboys de todas as
 * lojas; cada pedido só oferece quem atende a loja dele. Sem lojas ou sem o dado, não filtra.
 */
export function motoboysDasLojas(motoboys: ReadonlyArray<MotoboyCarga>, lojaIds: ReadonlyArray<string>): MotoboyCarga[] {
  if (lojaIds.length === 0) return [...motoboys]
  return motoboys.filter(
    (m) => m.lojas_atendidas_ids.length === 0 || lojaIds.every((id) => m.lojas_atendidas_ids.includes(id)),
  )
}
