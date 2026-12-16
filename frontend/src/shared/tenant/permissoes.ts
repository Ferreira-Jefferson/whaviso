// Permissão da loja ativa para esconder botões que o servidor nega com 403.
// Lê a mesma grade do menu (GET /acessos/minhas) e divide o cache com o módulo lojas.
// O servidor decide cada ação: isto só impede a tela de oferecer o que a api recusa.
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import { useTenant } from './context'

const MinhasPermissoesSaida = z.object({ por_loja: z.record(z.string(), z.array(z.string())) })

/**
 * A loja ativa libera esta permissão para o usuário logado? Enquanto a grade não chega, devolve
 * `false`: o botão fica escondido até a resposta, para nunca piscar numa tela que o cargo não usa.
 */
export function usePodeNaLojaAtiva(permissao: string): boolean {
  const { lojaAtiva } = useTenant()
  const { data } = useQuery({
    queryKey: ['lojas', 'minhas-permissoes'],
    enabled: lojaAtiva != null,
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof MinhasPermissoesSaida>>('/acessos/minhas', { schema: MinhasPermissoesSaida, signal }),
    select: (d) => d.por_loja,
  })
  if (!data || !lojaAtiva) return false
  return (data[lojaAtiva.id] ?? []).includes(permissao)
}
