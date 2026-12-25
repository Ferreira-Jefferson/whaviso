// POST /v1/<area>/trazer { loja_origem_id }: copia o cadastro para a loja do header x-loja-id.
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiClient } from '@/shared/api_client'
import { TrazerDeLojaSaida } from '@/shared/contracts/_generated/trazer_loja'
import { AREAS, type AreaTrazer } from './areas'

export interface ResultadoArea {
  area: AreaTrazer
  resultado?: TrazerDeLojaSaida
  erro?: string
}

interface Pedido {
  origemId: string
  /** Loja que a janela mostrou. Vai fixa no header: trocar de loja em outra aba não muda o destino. */
  destinoId: string
  areas: readonly AreaTrazer[]
}

/** Uma área por vez, cada uma tudo ou nada. O erro de uma não impede as outras e aparece na lista. */
async function trazer({ origemId, destinoId, areas }: Pedido): Promise<ResultadoArea[]> {
  const saida: ResultadoArea[] = []
  for (const area of areas) {
    try {
      const resultado = await apiClient.post<TrazerDeLojaSaida>(AREAS[area].rota, {
        body: { loja_origem_id: origemId },
        schema: TrazerDeLojaSaida,
        lojaId: destinoId,
      })
      saida.push({ area, resultado })
    } catch (e) {
      saida.push({ area, erro: e instanceof ApiError ? e.message : 'Não foi possível trazer. Tente de novo.' })
    }
  }
  return saida
}

const CACHES = ['cardapio', 'zonas', 'motoboys-conta', 'pessoas', 'despacho', 'pedidos', 'onboarding']

export function useTrazerDeLoja() {
  const qc = useQueryClient()
  return useMutation<ResultadoArea[], Error, Pedido>({
    mutationFn: trazer,
    onSettled: () => {
      for (const raiz of CACHES) void qc.invalidateQueries({ queryKey: [raiz] })
    },
  })
}
