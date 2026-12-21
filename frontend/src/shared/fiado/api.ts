// Fiado compartilhado entre o caixa e a ficha do cliente: a mesma lista e a mesma baixa.
// As regras (o que é dívida, pedido em problema ou cancelado) são do servidor.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  FiadoListaSaida,
  FiadoMarcadoSaida,
  type FormaPagamento,
} from '@/shared/contracts/_generated/caixa'

/** GET /v1/caixa/fiado?cliente_id=: as dívidas de fiado em aberto de um cliente. Só carrega com `ativo`. */
export function useFiadoDoCliente(clienteId: string, ativo: boolean) {
  return useQuery({
    queryKey: ['fiado', 'cliente', clienteId],
    enabled: ativo,
    queryFn: ({ signal }) =>
      apiClient.get<FiadoListaSaida>(`/caixa/fiado?cliente_id=${encodeURIComponent(clienteId)}`, {
        schema: FiadoListaSaida,
        signal,
      }),
  })
}

/** POST /v1/caixa/fiado/:pedidoId/baixa: o cliente pagou; informa a forma de pagamento. */
export function useBaixaFiado() {
  const qc = useQueryClient()
  return useMutation<FiadoMarcadoSaida, Error, { pedidoId: string; forma: FormaPagamento }>({
    mutationFn: ({ pedidoId, forma }) =>
      apiClient.post<FiadoMarcadoSaida>(`/caixa/fiado/${pedidoId}/baixa`, {
        body: { forma_pagamento: forma },
        schema: FiadoMarcadoSaida,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['caixa'] })
      void qc.invalidateQueries({ queryKey: ['clientes'] })
      void qc.invalidateQueries({ queryKey: ['fiado'] })
    },
  })
}
