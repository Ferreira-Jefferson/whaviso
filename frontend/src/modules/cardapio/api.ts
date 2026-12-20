// Camada de dados do cardapio. Raiz de cache ['cardapio']: toda mutacao invalida a raiz,
// entao a arvore e a biblioteca de grupos sempre recarregam juntas. Dados so pelo api_client;
// a loja ativa vai no header x-loja-id (nunca no corpo). Contratos: @/shared/contracts/_generated/cardapio.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import {
  CardapioResolvidoSaida,
  CategoriaAtualizar,
  CategoriaCriar,
  CategoriaSaida,
  CopiarItensSaida,
  DisponibilidadeEntrada,
  DisponibilidadeSaida,
  GrupoAtualizar,
  GrupoCriar,
  GrupoMutacaoSaida,
  GruposSaida,
  ItemAtualizar,
  ItemCriar,
  ItemMutacaoSaida,
  ItemSaida,
  OpcaoAtualizar,
  OpcaoCriar,
  OpcaoMutacaoSaida,
  type CardapioResolvidoSaida as ArvoreCardapio,
  type CategoriaSaida as Categoria,
} from '@/shared/contracts/_generated/cardapio'

import type { ExcecaoGrupo } from './ligacoes'

export const RAIZ = 'cardapio'

// Corpos das mutacoes: inferidos da entrada dos schemas (defaults viram opcionais).
type CriarCategoriaBody = z.input<typeof CategoriaCriar>
type AtualizarCategoriaBody = z.input<typeof CategoriaAtualizar>
type CriarItemBody = z.input<typeof ItemCriar>
type AtualizarItemBody = z.input<typeof ItemAtualizar>
type CriarGrupoBody = z.input<typeof GrupoCriar>
type AtualizarGrupoBody = z.input<typeof GrupoAtualizar>
type CriarOpcaoBody = z.input<typeof OpcaoCriar>
type AtualizarOpcaoBody = z.input<typeof OpcaoAtualizar>
type DisponibilidadeBody = z.input<typeof DisponibilidadeEntrada>

type ItemMutacao = z.infer<typeof ItemMutacaoSaida>
type GrupoMutacao = z.infer<typeof GrupoMutacaoSaida>
type OpcaoMutacao = z.infer<typeof OpcaoMutacaoSaida>
type Disponibilidade = z.infer<typeof DisponibilidadeSaida>

// ------------------------------------------------------------------ leitura
/** GET /v1/cardapio: arvore resolvida do painel (inclui inativos, com flags). */
export function useCardapio() {
  return useQuery({
    queryKey: [RAIZ, 'arvore'],
    queryFn: ({ signal }) =>
      apiClient.get<ArvoreCardapio>('/cardapio', { schema: CardapioResolvidoSaida, signal }),
  })
}

/** GET /v1/cardapio/grupos: biblioteca de grupos de opcoes (com as opcoes de cada um). */
export function useGrupos() {
  return useQuery({
    queryKey: [RAIZ, 'grupos'],
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof GruposSaida>>('/cardapio/grupos', { schema: GruposSaida, signal }),
    select: (d) => d.grupos,
  })
}

function useInvalidarRaiz() {
  const qc = useQueryClient()
  return () => void qc.invalidateQueries({ queryKey: [RAIZ] })
}

// --------------------------------------------------------------- categorias
export function useCriarCategoria() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Categoria, Error, CriarCategoriaBody>({
    mutationFn: (body) => apiClient.post<Categoria>('/cardapio/categorias', { body, schema: CategoriaSaida }),
    onSettled: invalidar,
  })
}

export function useAtualizarCategoria() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Categoria, Error, { id: string; body: AtualizarCategoriaBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.patch<Categoria>(`/cardapio/categorias/${id}`, { body, schema: CategoriaSaida }),
    onSettled: invalidar,
  })
}

/** PUT /v1/cardapio/categorias/:id/grupos: liga grupos de opcoes a categoria inteira (a api nao remove vinculo). */
export function useDefinirGruposDaCategoria() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Categoria, Error, { id: string; grupos: Array<{ grupo_id: string; ordem: number }> }>({
    mutationFn: ({ id, grupos }) =>
      apiClient.put<Categoria>(`/cardapio/categorias/${id}/grupos`, { body: { grupos }, schema: CategoriaSaida }),
    onSettled: invalidar,
  })
}

// -------------------------------------------------------------------- itens
export function useCriarItem() {
  const invalidar = useInvalidarRaiz()
  return useMutation<ItemMutacao, Error, CriarItemBody>({
    mutationFn: (body) => apiClient.post<ItemMutacao>('/cardapio/itens', { body, schema: ItemMutacaoSaida }),
    onSettled: invalidar,
  })
}

export function useAtualizarItem() {
  const invalidar = useInvalidarRaiz()
  return useMutation<ItemMutacao, Error, { id: string; body: AtualizarItemBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.patch<ItemMutacao>(`/cardapio/itens/${id}`, { body, schema: ItemMutacaoSaida }),
    onSettled: invalidar,
  })
}

/** PUT /v1/cardapio/itens/:id/grupos: troca as excecoes do item (liga ou tira grupos de opcoes). */
export function useDefinirGruposDoItem() {
  const invalidar = useInvalidarRaiz()
  return useMutation<unknown, Error, { id: string; excecoes: ExcecaoGrupo[] }>({
    mutationFn: ({ id, excecoes }) =>
      apiClient.put(`/cardapio/itens/${id}/grupos`, { body: { excecoes }, schema: ItemSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/cardapio/itens/copiar: copia itens (com grupos) para outra loja da mesma conta. */
export function useCopiarItens() {
  const invalidar = useInvalidarRaiz()
  return useMutation<CopiarItensSaida, Error, { loja_destino_id: string; item_ids: string[] }>({
    mutationFn: (body) => apiClient.post<CopiarItensSaida>('/cardapio/itens/copiar', { body, schema: CopiarItensSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/cardapio/itens/:id/disponibilidade: liga/desliga ou marca esgotado. */
export function useDisponibilidadeItem() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Disponibilidade, Error, { id: string; body: DisponibilidadeBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.post<Disponibilidade>(`/cardapio/itens/${id}/disponibilidade`, { body, schema: DisponibilidadeSaida }),
    onSettled: invalidar,
  })
}

// ------------------------------------------------------------------- grupos
export function useCriarGrupo() {
  const invalidar = useInvalidarRaiz()
  return useMutation<GrupoMutacao, Error, CriarGrupoBody>({
    mutationFn: (body) => apiClient.post<GrupoMutacao>('/cardapio/grupos', { body, schema: GrupoMutacaoSaida }),
    onSettled: invalidar,
  })
}

export function useAtualizarGrupo() {
  const invalidar = useInvalidarRaiz()
  return useMutation<GrupoMutacao, Error, { id: string; body: AtualizarGrupoBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.patch<GrupoMutacao>(`/cardapio/grupos/${id}`, { body, schema: GrupoMutacaoSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/cardapio/grupos/:id/arquivar: o grupo some das listas; o histórico de pedidos segue lendo. */
export function useApagarGrupo() {
  const invalidar = useInvalidarRaiz()
  return useMutation<unknown, Error, { id: string }>({
    mutationFn: ({ id }) => apiClient.post(`/cardapio/grupos/${id}/arquivar`),
    onSettled: invalidar,
  })
}

// ------------------------------------------------------------------- opcoes
export function useCriarOpcao() {
  const invalidar = useInvalidarRaiz()
  return useMutation<OpcaoMutacao, Error, { grupoId: string; body: CriarOpcaoBody }>({
    mutationFn: ({ grupoId, body }) =>
      apiClient.post<OpcaoMutacao>(`/cardapio/grupos/${grupoId}/opcoes`, { body, schema: OpcaoMutacaoSaida }),
    onSettled: invalidar,
  })
}

export function useAtualizarOpcao() {
  const invalidar = useInvalidarRaiz()
  return useMutation<OpcaoMutacao, Error, { id: string; body: AtualizarOpcaoBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.patch<OpcaoMutacao>(`/cardapio/opcoes/${id}`, { body, schema: OpcaoMutacaoSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/cardapio/opcoes/:id/mover: passa a opção para outro grupo (não existe apagar). */
export function useMoverOpcao() {
  const invalidar = useInvalidarRaiz()
  return useMutation<OpcaoMutacao, Error, { id: string; grupoId: string }>({
    mutationFn: ({ id, grupoId }) =>
      apiClient.post<OpcaoMutacao>(`/cardapio/opcoes/${id}/mover`, { body: { grupo_id: grupoId }, schema: OpcaoMutacaoSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/cardapio/opcoes/:id/disponibilidade: liga/desliga ou marca esgotado. */
export function useDisponibilidadeOpcao() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Disponibilidade, Error, { id: string; body: DisponibilidadeBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.post<Disponibilidade>(`/cardapio/opcoes/${id}/disponibilidade`, { body, schema: DisponibilidadeSaida }),
    onSettled: invalidar,
  })
}
