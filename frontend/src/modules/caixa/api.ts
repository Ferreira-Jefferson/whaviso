// Camada de dados do modulo caixa (PDV): sessao de caixa da loja ativa.
// Estado de servidor via TanStack Query; dados so pelo api_client. Raiz de cache ['caixa'].
// A loja efetiva vem do header x-loja-id (api_client), nunca do corpo (SEC-002).
// Dinheiro sempre em centavos (inteiro).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  CaixaRelatorioSaida,
  CaixaSaida,
  FiadoCandidatosSaida,
  FiadoListaSaida,
  FiadoMarcadoSaida,
  MovimentoSaida,
  SessaoAbertaSaida,
  type CaixaAbrirEntrada,
  type CaixaFecharEntrada,
  type FormaPagamento,
  type MovimentoEntrada,
} from '@/shared/contracts/_generated/caixa'

export const RAIZ = 'caixa'

/** GET /v1/caixa/aberto: sessao de caixa aberta da loja ativa (ou { caixa: null }). */
export function useSessaoAberta() {
  return useQuery({
    queryKey: [RAIZ, 'aberto'],
    queryFn: ({ signal }) =>
      apiClient.get<SessaoAbertaSaida>('/caixa/aberto', { schema: SessaoAbertaSaida, signal }),
  })
}

/** GET /v1/caixa/ultimo-fechado: o último caixa fechado da loja (ou { caixa: null }). */
export function useUltimoFechado(ativo: boolean) {
  return useQuery({
    queryKey: [RAIZ, 'ultimo-fechado'],
    enabled: ativo,
    queryFn: ({ signal }) =>
      apiClient.get<SessaoAbertaSaida>('/caixa/ultimo-fechado', { schema: SessaoAbertaSaida, signal }),
  })
}

/** GET /v1/caixa/:id/relatorio: totais por forma, vendas/sangrias/suprimentos e movimentos. */
export function useRelatorioCaixa(caixaId: string | null | undefined) {
  return useQuery({
    queryKey: [RAIZ, 'relatorio', caixaId],
    enabled: caixaId != null,
    queryFn: ({ signal }) =>
      apiClient.get<CaixaRelatorioSaida>(`/caixa/${caixaId}/relatorio`, {
        schema: CaixaRelatorioSaida,
        signal,
      }),
  })
}

/** POST /v1/caixa/abrir: abre a sessao com o saldo inicial (troco em gaveta). */
export function useAbrirCaixa() {
  const qc = useQueryClient()
  return useMutation<CaixaSaida, Error, CaixaAbrirEntrada>({
    mutationFn: (body) => apiClient.post<CaixaSaida>('/caixa/abrir', { body, schema: CaixaSaida }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

/** POST /v1/caixa/:id/movimentos: lanca venda, sangria ou suprimento na sessao aberta. */
export function useRegistrarMovimento() {
  const qc = useQueryClient()
  return useMutation<MovimentoSaida, Error, { caixaId: string } & MovimentoEntrada>({
    mutationFn: ({ caixaId, ...body }) =>
      apiClient.post<MovimentoSaida>(`/caixa/${caixaId}/movimentos`, { body, schema: MovimentoSaida }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

/** POST /v1/caixa/:id/incluir-anteriores: inclui no turno os pedidos entregues antes da abertura. */
export function useIncluirAnteriores() {
  const qc = useQueryClient()
  return useMutation<CaixaSaida, Error, { caixaId: string }>({
    mutationFn: ({ caixaId }) =>
      apiClient.post<CaixaSaida>(`/caixa/${caixaId}/incluir-anteriores`, { body: {}, schema: CaixaSaida }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

/** POST /v1/caixa/:id/fechar: confere o saldo informado e encerra a sessao. */
export function useFecharCaixa() {
  const qc = useQueryClient()
  return useMutation<CaixaSaida, Error, { caixaId: string } & CaixaFecharEntrada>({
    mutationFn: ({ caixaId, ...body }) =>
      apiClient.post<CaixaSaida>(`/caixa/${caixaId}/fechar`, { body, schema: CaixaSaida }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

/** GET /v1/caixa/fiado: quem ainda deve (pedidos fiado sem baixa). */
export function useFiado() {
  return useQuery({
    queryKey: [RAIZ, 'fiado'],
    queryFn: ({ signal }) => apiClient.get<FiadoListaSaida>('/caixa/fiado', { schema: FiadoListaSaida, signal }),
  })
}

/** GET /v1/caixa/fiado/candidatos: pedidos recentes que ainda podem virar fiado. Só carrega com `ativo`. */
export function useFiadoCandidatos(ativo: boolean) {
  return useQuery({
    queryKey: [RAIZ, 'fiado', 'candidatos'],
    enabled: ativo,
    queryFn: ({ signal }) =>
      apiClient.get<FiadoCandidatosSaida>('/caixa/fiado/candidatos', { schema: FiadoCandidatosSaida, signal }),
  })
}

/** POST /v1/caixa/fiado/:pedidoId: marca o pedido como fiado (cliente paga depois). */
export function useMarcarFiado() {
  const qc = useQueryClient()
  return useMutation<FiadoMarcadoSaida, Error, { pedidoId: string }>({
    mutationFn: ({ pedidoId }) =>
      apiClient.post<FiadoMarcadoSaida>(`/caixa/fiado/${pedidoId}`, { body: {}, schema: FiadoMarcadoSaida }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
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
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

export type { CaixaSaida, CaixaRelatorioSaida, MovimentoSaida }
