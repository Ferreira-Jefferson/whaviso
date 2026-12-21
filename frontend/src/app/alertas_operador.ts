// Alertas do console da plataforma: o banner no topo do OperadorShell mostra quantos problemas a
// equipe precisa olhar, com um link por cartão do painel. Usa a mesma rota do painel
// (GET /plataforma-painel/saude), mas com chave de cache e schema próprios: o app/ não importa módulo.
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { useSessao } from '@/shared/auth'
import { apiClient } from '@/shared/api_client'
import { usePermissoesOperador } from './sonda_operador'

const AlertasSaude = z.object({
  alertas: z.array(z.object({ chave: z.string(), titulo: z.string(), quantidade: z.number().int().positive() })),
})
export type AlertaOperador = z.infer<typeof AlertasSaude>['alertas'][number]

/** Só consulta quem tem `painel:ver` (a api barra os demais). Sem a grade ainda, não consulta. */
export function useAlertasOperador(): AlertaOperador[] {
  const { status, userId } = useSessao()
  const permissoes = usePermissoesOperador()
  const pode = permissoes?.has('painel:ver') === true
  const { data } = useQuery({
    queryKey: ['operador', 'alertas', userId],
    enabled: status === 'logado' && userId != null && pode,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof AlertasSaude>>('/plataforma-painel/saude', { schema: AlertasSaude, signal, semLoja: true }),
  })
  return data?.alertas ?? []
}
