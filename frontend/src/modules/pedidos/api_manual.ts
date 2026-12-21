// Dados auxiliares do pedido manual (telefone/balcao): cliente, enderecos, cardapio pedivel, taxa da zona
// e regras da encomenda. Tudo pela api REST; o modulo nao importa outro modulo (contratos de _generated).
import type { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import { CardapioResolvidoSaida } from '@/shared/contracts/_generated/cardapio'
import {
  ClienteDetalheSaida,
  ClienteListaSaida,
  ClienteSaida,
  EnderecoListaSaida,
  EnderecoSaida,
  EnderecoEntrada,
  TelefoneRevelarSaida,
} from '@/shared/contracts/_generated/clientes'
import { AgendamentoGetSaida } from '@/shared/contracts/_generated/disponibilidade'
import { ResolverZonaSaida, ZonaListaSaida } from '@/shared/contracts/_generated/zonas_entrega'

const RAIZ = 'pedido_manual'


/** Mesma regra da api: termo só com dígitos e pontuação de telefone vai por POST (o número não pode ir na URL). */
const PARECE_TELEFONE = /^[\d\s()+\-.]+$/

export const pareceTelefone = (q: string): boolean => PARECE_TELEFONE.test(q.trim())

/** Telefone completo com DDD tem 10 dígitos ou mais; abaixo disso a api não busca por número. */
export const telefoneCompleto = (q: string): boolean => q.replace(/\D/g, '').length >= 10

/**
 * Busca por nome (GET /v1/clientes?q=) ou por telefone completo (POST /v1/clientes/buscar), com 2+ caracteres.
 * Telefone incompleto não consulta: a tela avisa que falta número.
 */
export function useBuscarClientes(q: string) {
  const termo = q.trim()
  const porTelefone = pareceTelefone(termo)
  return useQuery({
    queryKey: [RAIZ, 'clientes', porTelefone ? 'telefone' : 'nome', termo],
    enabled: termo.length >= 2 && (!porTelefone || telefoneCompleto(termo)),
    retry: false,
    queryFn: ({ signal }) =>
      porTelefone
        ? apiClient.post<z.infer<typeof ClienteListaSaida>>('/clientes/buscar', {
            body: { telefone: termo, limite: 6 }, schema: ClienteListaSaida, signal,
          })
        : apiClient.get<z.infer<typeof ClienteListaSaida>>('/clientes', { query: { q: termo, limite: 6 }, schema: ClienteListaSaida, signal }),
  })
}

/** POST /v1/clientes/buscar: acha cliente pelo telefone completo (E.164). */
export function useCriarOuAcharCliente() {
  const qc = useQueryClient()
  return useMutation<{ id: string; suspeito?: boolean; suspeito_motivo?: string | null }, Error, { telefone: string; nome: string }>({
    mutationFn: async ({ telefone, nome }) => {
      const achados = await apiClient.post<z.infer<typeof ClienteListaSaida>>('/clientes/buscar', {
        body: { telefone, limite: 1 },
        schema: ClienteListaSaida,
      })
      const existente = achados.itens[0]
      if (existente) return { id: existente.id, suspeito: existente.suspeito, suspeito_motivo: existente.suspeito_motivo }
      return apiClient.post<z.infer<typeof ClienteSaida>>('/clientes', { body: { telefone, nome }, schema: ClienteSaida })
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
    },
  })
}

/** GET /v1/clientes/:id: a ficha do cliente. O Novo pedido lê dela a última forma de pagamento para sugerir. */
export function useClienteDetalhe(clienteId: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'detalhe', clienteId],
    enabled: clienteId !== null,
    retry: false,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof ClienteDetalheSaida>>(`/clientes/${clienteId}`, { schema: ClienteDetalheSaida, signal }),
  })
}

/** GET /v1/clientes/:id/enderecos */
export function useEnderecosDoCliente(clienteId: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'enderecos', clienteId],
    enabled: clienteId !== null,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof EnderecoListaSaida>>(`/clientes/${clienteId}/enderecos`, { schema: EnderecoListaSaida, signal }),
  })
}

/** POST /v1/clientes/:id/enderecos */
export function useCriarEndereco() {
  const qc = useQueryClient()
  return useMutation<z.infer<typeof EnderecoSaida>, Error, { clienteId: string; body: z.infer<typeof EnderecoEntrada> }>({
    mutationFn: ({ clienteId, body }) =>
      apiClient.post<z.infer<typeof EnderecoSaida>>(`/clientes/${clienteId}/enderecos`, { body, schema: EnderecoSaida }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ, 'enderecos'] })
    },
  })
}

/** GET /v1/cardapio: a árvore inteira com o flag `pedivel`; a tela separa o que dá para pedir do que está bloqueado. */
export function useCardapioPedivel(ativo: boolean) {
  return useQuery({
    queryKey: [RAIZ, 'cardapio'],
    enabled: ativo,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof CardapioResolvidoSaida>>('/cardapio', { schema: CardapioResolvidoSaida, signal }),
  })
}

/** O que a tela sabe do local da entrega: endereco salvo, endereco digitado ou so o bairro. */
export type LocalDaEntrega =
  | { enderecoId: string }
  | { endereco: { logradouro: string; numero?: string; bairro?: string } }
  | { bairro: string }

/**
 * POST /v1/zonas/resolver: zona e taxa da entrega. O servidor decide: casa por bairro e, quando a loja
 * tem zona por raio ou poligono, acha o ponto do endereco sozinho. `sem_coordenada` = nao achou o ponto.
 */
export function useTaxaDaEntrega(local: LocalDaEntrega | null) {
  return useQuery({
    queryKey: [RAIZ, 'zona', local],
    enabled: local !== null,
    queryFn: () => {
      const body =
        local && 'enderecoId' in local
          ? { endereco_id: local.enderecoId }
          : local && 'endereco' in local
            ? { endereco: local.endereco }
            : { bairro: (local as { bairro: string }).bairro }
      return apiClient.post<z.infer<typeof ResolverZonaSaida>>('/zonas/resolver', { body, schema: ResolverZonaSaida })
    },
  })
}

/** GET /v1/zonas: as zonas da loja, para o "Ver taxas" do Novo pedido (leitura; mesma consulta de `useLojaTemZonaDeEntrega`). */
export function useZonasParaTaxas(ativo: boolean) {
  return useQuery({
    queryKey: [RAIZ, 'zonas_ativas'],
    enabled: ativo,
    queryFn: ({ signal }) => apiClient.get<z.infer<typeof ZonaListaSaida>>('/zonas', { schema: ZonaListaSaida, signal }),
  })
}

/** GET /v1/zonas: a loja entrega? (tem ao menos uma zona ativa). `null` enquanto carrega. */
export function useLojaTemZonaDeEntrega(ativo: boolean): boolean | null {
  const q = useQuery({
    queryKey: [RAIZ, 'zonas_ativas'],
    enabled: ativo,
    queryFn: ({ signal }) => apiClient.get<z.infer<typeof ZonaListaSaida>>('/zonas', { schema: ZonaListaSaida, signal }),
  })
  return q.data ? q.data.itens.some((zn) => zn.ativo) : null
}

/** GET /v1/disponibilidade/agendamento: antecedencia minima e sinal da loja. */
export function useRegrasEncomenda(ativo: boolean) {
  return useQuery({
    queryKey: [RAIZ, 'regras'],
    enabled: ativo,
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof AgendamentoGetSaida>>('/disponibilidade/agendamento', { schema: AgendamentoGetSaida, signal }),
  })
}

/** POST /v1/clientes/:id/telefone/revelar: número inteiro do cliente (dono e gerente; a api audita). Sem cache. */
export async function revelarTelefoneDoCliente(id: string): Promise<string> {
  const r = await apiClient.post<z.infer<typeof TelefoneRevelarSaida>>(`/clientes/${id}/telefone/revelar`, {
    schema: TelefoneRevelarSaida,
  })
  return r.telefone
}
