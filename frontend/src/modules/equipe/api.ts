// Camada de dados do modulo `equipe` (quem tem acesso a conta e a cada loja). Espelha o backend
// `modules/conta` (rotas /v1/conta/*). A conta e o papel de quem chama vem do token; o corpo so
// leva o e-mail, o cargo e a loja convidada. Raiz de cache ['equipe'].
//   GET  /v1/conta/membros                 quem ja tem acesso (com e-mail)
//   PATCH /v1/conta/membros/:id            tira (ativo=false) ou devolve o acesso
//   GET  /v1/conta/convites                convites pendentes
//   POST /v1/conta/convites                convida por e-mail para UMA loja (uma chamada por loja)
//   POST /v1/conta/convites/:id/revogar    cancela um convite pendente
//   POST /v1/conta/convites/aceitar        aceite do convidado (sem loja ativa)
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  ConviteAceitarSaida,
  ConviteSaida,
  ConvitesSaida,
  MembroSaida,
  MembrosSaida,
} from '@/shared/contracts/_generated/conta'
import type { z } from 'zod'

export const RAIZ = 'equipe'

export type Membro = z.infer<typeof MembroSaida>
export type Convite = z.infer<typeof ConviteSaida>
export type CargoConvite = 'gerente' | 'atendente' | 'financeiro' | 'convidado'

// Quem aceita o convite faz isso em outra sessão, e nenhum evento avisa a tela da dona. Por isso
// as duas listas se refrescam sozinhas: a cada 15 s com a aba aberta e ao voltar para a aba.
const REFRESCO_EQUIPE = {
  staleTime: 0,
  refetchInterval: 15_000,
  refetchOnWindowFocus: true,
} as const

export function useMembros() {
  return useQuery({
    ...REFRESCO_EQUIPE,
    queryKey: [RAIZ, 'membros'],
    queryFn: ({ signal }) => apiClient.get<z.infer<typeof MembrosSaida>>('/conta/membros', { schema: MembrosSaida, signal }),
    select: (d) => d.membros,
  })
}

export function useConvites() {
  return useQuery({
    ...REFRESCO_EQUIPE,
    queryKey: [RAIZ, 'convites'],
    queryFn: ({ signal }) => apiClient.get<z.infer<typeof ConvitesSaida>>('/conta/convites', { schema: ConvitesSaida, signal }),
    select: (d) => d.convites,
  })
}

/**
 * Convida o e-mail para uma ou mais lojas: um convite por loja, todos com o mesmo e-mail. O aceite de
 * qualquer um leva todos. Devolve o link do primeiro (so existe nesta resposta, nunca mais).
 */
export function useConvidar() {
  const qc = useQueryClient()
  return useMutation<string, Error, { email: string; papel: CargoConvite; lojaIds: string[] }>({
    mutationFn: async ({ email, papel, lojaIds }) => {
      let link = ''
      for (const lojaId of lojaIds) {
        const c = await apiClient.post<Convite>('/conta/convites', {
          body: { email, papel, loja_destino_id: lojaId },
          schema: ConviteSaida,
        })
        if (!link && c.link) link = c.link
      }
      return link
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

export function useCancelarConvite() {
  const qc = useQueryClient()
  return useMutation<void, Error, string[]>({
    // Uma pessoa convidada para várias lojas tem um convite por loja: cancela todos.
    mutationFn: async (ids) => {
      for (const id of ids) await apiClient.post(`/conta/convites/${id}/revogar`)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

/**
 * Gera um link novo para um convite pendente. O link antigo some junto com o convite (o banco só
 * guarda o hash do token): revoga o convite e cria outro igual (mesmo e-mail, cargo e loja).
 * Devolve o link novo, que só existe nesta resposta.
 */
export function useGerarNovoLink() {
  const qc = useQueryClient()
  return useMutation<string, Error, Convite[]>({
    mutationFn: async (convites) => {
      let link = ''
      for (const c of convites) {
        // Com e-mail, a api troca sozinha o convite pendente do mesmo e-mail e loja. Revogar antes
        // tiraria a liberacao de login do e-mail, e a criacao seguinte recusaria (acesso_revogado).
        if (!c.email) await apiClient.post(`/conta/convites/${c.id}/revogar`)
        const novo = await apiClient.post<Convite>('/conta/convites', {
          body: { ...(c.email ? { email: c.email } : {}), papel: c.papel, loja_destino_id: c.loja_id },
          schema: ConviteSaida,
        })
        // Um aceite leva todos os convites do e-mail: um link só basta para as lojas todas.
        if (!link) link = novo.link ?? ''
      }
      return link
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

/** Tira (ativo=false) ou devolve (ativo=true) o acesso de um membro, ou troca o cargo dele (papel). */
export function useAlterarAcesso() {
  const qc = useQueryClient()
  return useMutation<Membro, Error, { id: string; ativo?: boolean; papel?: CargoConvite }>({
    mutationFn: ({ id, ...corpo }) =>
      apiClient.patch<Membro>(`/conta/membros/${id}`, { body: corpo, schema: MembroSaida }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

/** Aceite do convite pelo link. `semLoja`: quem aceita ainda nao tem loja (nem x-loja-id). */
export function useAceitarConvite() {
  return useMutation<z.infer<typeof ConviteAceitarSaida>, Error, string>({
    mutationFn: (token) =>
      apiClient.post('/conta/convites/aceitar', { body: { token }, schema: ConviteAceitarSaida, semLoja: true }),
  })
}
