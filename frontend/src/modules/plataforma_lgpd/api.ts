// Camada de dados do fluxo de LGPD do console. Rota de plataforma: `semLoja`.
//   POST /v1/plataforma-lgpd/anonimizar-cliente        { telefone, motivo }
// A api anonimiza o titular em todas as lojas onde o telefone existe.
import { useMutation } from '@tanstack/react-query'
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
