// Camada de dados do onboarding (raiz de cache ['onboarding']). Read-model do servidor: nada e
// gravado nem calculado no cliente. Loja ativa vai no header x-loja-id (nunca no corpo).
import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import { OnboardingSaida } from '@/shared/contracts/_generated/onboarding'

export const RAIZ = 'onboarding'

/** GET /v1/onboarding: checklist da loja ativa + tempo ate o primeiro pedido. */
export function useOnboarding(opcoes?: { enabled?: boolean }) {
  useReconsultarQuandoCardapioMuda(opcoes?.enabled ?? true)
  return useQuery({
    queryKey: [RAIZ],
    enabled: opcoes?.enabled ?? true,
    // 403 (papel sem loja:gerir) nao melhora com nova tentativa.
    retry: false,
    queryFn: ({ signal }) => apiClient.get<OnboardingSaida>('/onboarding', { schema: OnboardingSaida, signal }),
  })
}

/**
 * A importação do cardápio grava item por item sem passar pelo MutationCache, então só invalida
 * a chave ['cardapio']. Escuta essa invalidação e reconsulta o guia, para a faixa "N de M passos"
 * andar sem recarregar a página (patricia-r10-p3-faixa-passos).
 */
export function useReconsultarQuandoCardapioMuda(ativo: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!ativo) return
    return qc.getQueryCache().subscribe((evento) => {
      if (evento.type === 'updated' && evento.action.type === 'invalidate' && evento.query.queryKey[0] === 'cardapio') {
        void qc.invalidateQueries({ queryKey: [RAIZ] })
      }
    })
  }, [qc, ativo])
}
