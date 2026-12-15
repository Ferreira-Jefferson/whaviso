// Camada de dados do motoboy da conta: uma pessoa de entrega que atende várias lojas da mesma
// conta. Raiz de cache ['motoboys-conta']. Este módulo NUNCA importa outro módulo.
//   GET  /motoboys-conta                         lista { itens, lojas }
//   POST /motoboys-conta/:id/lojas               marca mais uma loja ({ loja_destino_id })
//   POST /motoboys-conta/:id/unir                une um cadastro duplicado ({ outro_id })
//   POST /motoboys-conta/:id/lojas/:lojaId/separar  tira a pessoa de uma loja
// Toda escrita devolve a lista nova. O acerto e o histórico continuam por loja.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  MotoboyContaListaSaida,
  type MotoboyContaAtenderEntrada,
  type MotoboyContaUnirEntrada,
} from '@/shared/contracts/_generated/motoboys_conta'

export const RAIZ = 'motoboys-conta'

export type { MotoboyContaSaida } from '@/shared/contracts/_generated/motoboys_conta'

export function useMotoboysConta() {
  return useQuery({
    queryKey: [RAIZ],
    queryFn: ({ signal }) =>
      apiClient.get<MotoboyContaListaSaida>('/motoboys-conta', { schema: MotoboyContaListaSaida, signal }),
  })
}

function useEscrita<V>(chamar: (v: V) => Promise<MotoboyContaListaSaida>) {
  const qc = useQueryClient()
  return useMutation<MotoboyContaListaSaida, Error, V>({
    mutationFn: chamar,
    // Despacho, pessoas e acerto leem o mesmo grupo: invalida tudo que depende dele.
    onSuccess: (lista) => {
      qc.setQueryData([RAIZ], lista)
      void qc.invalidateQueries({ queryKey: ['despacho'] })
      void qc.invalidateQueries({ queryKey: ['pessoas'] })
    },
  })
}

export function useAtenderEm() {
  return useEscrita<{ id: string } & MotoboyContaAtenderEntrada>(({ id, ...body }) =>
    apiClient.post<MotoboyContaListaSaida>(`/motoboys-conta/${id}/lojas`, { body, schema: MotoboyContaListaSaida }),
  )
}

export function useUnir() {
  return useEscrita<{ id: string } & MotoboyContaUnirEntrada>(({ id, ...body }) =>
    apiClient.post<MotoboyContaListaSaida>(`/motoboys-conta/${id}/unir`, { body, schema: MotoboyContaListaSaida }),
  )
}

export function useSeparar() {
  return useEscrita<{ id: string; lojaId: string }>(({ id, lojaId }) =>
    apiClient.post<MotoboyContaListaSaida>(`/motoboys-conta/${id}/lojas/${lojaId}/separar`, {
      body: {},
      schema: MotoboyContaListaSaida,
    }),
  )
}
