// Camada de dados do kanban de pedidos. Raiz de cache ['pedidos'] (invalidada pelo realtime).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import { usePodeNaLojaAtiva } from '@/shared/tenant'
import {
  PedidoDetalheSaida,
  PedidoEncomendasSaida,
  PedidoKanbanSaida,
  type PedidoCriarManualEntrada,
  type ColunaKanban,
  type PedidoStatusEntrada,
} from '@/shared/contracts/_generated/pedidos'
import { PagamentoSaida } from '@/shared/contracts/_generated/pagamentos'
import type { ModalidadePedido, OrigemPedido } from '@/shared/contracts/_generated/enums'
import type { FormaPagamento } from '@/shared/contracts/_generated/caixa'

export interface FiltrosKanban {
  modalidade?: ModalidadePedido
  origem?: OrigemPedido
  /** Dia de negocio AAAA-MM-DD (America/Sao_Paulo). */
  data: string
}

export const RAIZ = 'pedidos'

/** GET /v1/pedidos: as 5 colunas do kanban. */
export function useKanban(filtros: FiltrosKanban) {
  // Cargo sem `pedidos:ver` (ex.: financeiro) cai nesta tela por instantes antes do redirecionamento
  // do shell: sem a permissão não chama a api, que responderia 403.
  const podeVer = usePodeNaLojaAtiva('pedidos:ver')
  return useQuery({
    enabled: podeVer,
    queryKey: [RAIZ, 'kanban', filtros],
    queryFn: ({ signal }) =>
      apiClient.get<PedidoKanbanSaida>('/pedidos', {
        query: { ...filtros, limite: 100 },
        schema: PedidoKanbanSaida,
        signal,
      }),
  })
}

/**
 * O quadro com o cartão já na etapa nova, no topo da coluna. Os destinos continuam os antigos até a api
 * responder, então a tela trava o cartão enquanto a mudança está em curso.
 */
export function comCartaoMovido(quadro: PedidoKanbanSaida, id: string, para: PedidoStatusEntrada['para']): PedidoKanbanSaida {
  const cartao = Object.values(quadro.colunas).flatMap((c) => c?.itens ?? []).find((c) => c.id === id)
  if (!cartao || cartao.status === para) return quadro
  const colunas: PedidoKanbanSaida['colunas'] = {}
  for (const [chave, coluna] of Object.entries(quadro.colunas)) {
    if (coluna) colunas[chave as ColunaKanban] = { ...coluna, itens: coluna.itens.filter((c) => c.id !== id) }
  }
  const destino = colunas[para as ColunaKanban] ?? { itens: [], proximoCursor: null }
  colunas[para as ColunaKanban] = { ...destino, itens: [{ ...cartao, status: para }, ...destino.itens] }
  return { colunas }
}

/** A api vai pedir confirmação antes de mudar: o cartão só anda depois do sim. */
function pedeConfirmacao(quadro: PedidoKanbanSaida, v: { id: string } & PedidoStatusEntrada): boolean {
  if (quadro.colunas.entregue?.itens.some((c) => c.id === v.id) && !v.confirmar_voltar_entregue) return true
  if (v.para !== 'saiu_entrega' || v.confirmar_fora_da_area) return false
  return Object.values(quadro.colunas).some((c) => c?.itens.some((i) => i.id === v.id && i.fora_da_area))
}

type QuadrosAntes = [readonly unknown[], PedidoKanbanSaida | undefined][]

/** POST /v1/pedidos/:id/status: leva o pedido a qualquer etapa (problema e cancelado levam motivo). */
export function useMudarStatus() {
  const qc = useQueryClient()
  return useMutation<PedidoDetalheSaida, Error, { id: string } & PedidoStatusEntrada, { antes: QuadrosAntes }>({
    // O cartão muda de coluna na hora; se a api recusa, volta para onde estava.
    onMutate: async (v) => {
      const queryKey = [RAIZ, 'kanban']
      await qc.cancelQueries({ queryKey })
      const antes = qc.getQueriesData<PedidoKanbanSaida>({ queryKey })
      qc.setQueriesData<PedidoKanbanSaida>({ queryKey }, (q) => (!q || pedeConfirmacao(q, v) ? q : comCartaoMovido(q, v.id, v.para)))
      return { antes }
    },
    onError: (_e, _v, ctx) => ctx?.antes.forEach(([chave, quadro]) => qc.setQueryData(chave, quadro)),
    mutationFn: ({ id, para, motivo, confirmar_fora_da_area, confirmar_voltar_entregue, forma_pagamento }) =>
      apiClient.post<PedidoDetalheSaida>(`/pedidos/${id}/status`, {
        body: {
          para,
          ...(motivo ? { motivo } : {}),
          ...(confirmar_fora_da_area ? { confirmar_fora_da_area: true } : {}),
          ...(confirmar_voltar_entregue ? { confirmar_voltar_entregue: true } : {}),
          ...(forma_pagamento ? { forma_pagamento } : {}),
        },
        schema: PedidoDetalheSaida,
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

/** GET /v1/pedidos/:id: ficha completa (itens com opcoes, pagamento, troco, endereco). */
export function usePedido(id: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'detalhe', id],
    enabled: id !== null,
    queryFn: ({ signal }) =>
      apiClient.get<PedidoDetalheSaida>(`/pedidos/${id}`, { schema: PedidoDetalheSaida, signal }),
  })
}

/** GET /v1/pedidos/encomendas: pedidos com data de entrega entre dois dias (AAAA-MM-DD). */
export function useEncomendas(de: string, ate: string) {
  return useQuery({
    queryKey: [RAIZ, 'encomendas', de, ate],
    queryFn: ({ signal }) =>
      apiClient.get<PedidoEncomendasSaida>('/pedidos/encomendas', {
        query: { de, ate },
        schema: PedidoEncomendasSaida,
        signal,
      }),
  })
}

/** POST /v1/pedidos/:id/sinal: registra o sinal ja recebido. */
export function useRegistrarSinal() {
  const qc = useQueryClient()
  return useMutation<PedidoDetalheSaida, Error, { id: string; sinal_centavos: number; sinal_forma?: FormaPagamento }>({
    mutationFn: ({ id, sinal_centavos, sinal_forma }) =>
      apiClient.post<PedidoDetalheSaida>(`/pedidos/${id}/sinal`, {
        body: { sinal_centavos, ...(sinal_forma ? { sinal_forma } : {}) },
        schema: PedidoDetalheSaida,
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

/**
 * POST /v1/pagamentos/pedidos/:id: gera o Pix do pedido. `automatico` cobra o sinal na encomenda de loja
 * que pede sinal; `total` cobra o que falta do total. O valor sai da api, nunca do cliente.
 */
export function useCobrarPixDoPedido() {
  const qc = useQueryClient()
  return useMutation<PagamentoSaida, Error, { id: string; modo: 'automatico' | 'total' }>({
    mutationFn: ({ id, modo }) =>
      apiClient.post<PagamentoSaida>(`/pagamentos/pedidos/${id}`, { body: { modo }, schema: PagamentoSaida }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

const ModoPixSaida = z.object({ pix_modo: z.enum(['chave_propria', 'intermediado']) }).passthrough()

/**
 * GET /v1/pagamentos/config: só o modo do Pix da loja (chave própria ou intermediado). Define se o
 * Pix cai conciliado sozinho (intermediado) ou se o dono marca como pago. Mesmo cache da tela de Pagamentos.
 */
export function useModoPix() {
  return useQuery({
    queryKey: ['pagamentos', 'config'],
    queryFn: ({ signal }) => apiClient.get<z.infer<typeof ModoPixSaida>>('/pagamentos/config', { schema: ModoPixSaida, signal }),
    select: (d) => d.pix_modo,
    staleTime: 30_000,
  })
}

/** POST /v1/pedidos: pedido manual (telefone ou balcao). */
export function useCriarPedido() {
  const qc = useQueryClient()
  return useMutation<PedidoDetalheSaida, Error, PedidoCriarManualEntrada>({
    mutationFn: (body) => apiClient.post<PedidoDetalheSaida>('/pedidos', { body, schema: PedidoDetalheSaida }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

export type { ColunaKanban }
