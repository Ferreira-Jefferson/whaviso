// Camada de dados do estoque. Duas sub-arvores de cache sob a raiz ['estoque']:
//   ['estoque','insumos', incluirInativos] -> lista de insumos (materia-prima)
//   ['estoque','ficha', itemId]            -> ficha tecnica de um item do cardapio
// Toda mutacao de insumo/movimento invalida ['estoque'] (lista + baixo estoque recarregam
// juntos). Dados so pelo apiClient; a loja ativa vai no header x-loja-id (nunca no corpo).
// Contratos: @/shared/contracts/_generated/{estoque_insumos,ficha_tecnica}.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import {
  InsumoAtualizarEntrada,
  InsumoCriarEntrada,
  InsumoListaSaida,
  InsumoSaida,
  MovimentoInsumoAplicadoSaida,
  MovimentoInsumoEntrada,
  MovimentoInsumoListaSaida,
  type InsumoDto,
  type MovimentoInsumoDto,
} from '@/shared/contracts/_generated/estoque_insumos'
import {
  FichaTecnicaEntrada,
  FichaTecnicaSaida,
  type FichaTecnicaSaida as FichaTecnica,
} from '@/shared/contracts/_generated/ficha_tecnica'
import {
  EstoqueItemSaida,
  EstoqueListaSaida,
  type EstoqueItemDto,
} from '@/shared/contracts/_generated/estoque_itens'
import { CardapioResolvidoSaida } from '@/shared/contracts/_generated/cardapio'

export const RAIZ = 'estoque'

/** Item do cardapio achatado para escolher a ficha (so o que a tela precisa). */
export interface ItemCardapioResumo {
  id: string
  nome: string
  categoria: string
}

// Corpos das mutacoes: inferidos da ENTRADA dos schemas (defaults viram opcionais).
type CriarInsumoBody = z.input<typeof InsumoCriarEntrada>
type AtualizarInsumoBody = z.input<typeof InsumoAtualizarEntrada>
type MovimentoBody = z.input<typeof MovimentoInsumoEntrada>
type FichaBody = z.input<typeof FichaTecnicaEntrada>

type InsumoAplicado = z.infer<typeof MovimentoInsumoAplicadoSaida>

function useInvalidarRaiz() {
  const qc = useQueryClient()
  return () => void qc.invalidateQueries({ queryKey: [RAIZ] })
}

// ------------------------------------------------------------------ insumos
/** GET /v1/estoque-insumos: lista de insumos da loja (com flag abaixo_minimo). */
export function useInsumos(incluirInativos = false) {
  return useQuery({
    queryKey: [RAIZ, 'insumos', incluirInativos],
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof InsumoListaSaida>>('/estoque-insumos', {
        schema: InsumoListaSaida,
        query: { incluir_inativos: incluirInativos },
        signal,
      }),
    select: (d) => d.itens,
  })
}

export function useCriarInsumo() {
  const invalidar = useInvalidarRaiz()
  return useMutation<InsumoDto, Error, CriarInsumoBody>({
    mutationFn: (body) => apiClient.post<InsumoDto>('/estoque-insumos', { body, schema: InsumoSaida }),
    onSettled: invalidar,
  })
}

export function useAtualizarInsumo() {
  const invalidar = useInvalidarRaiz()
  return useMutation<InsumoDto, Error, { id: string; body: AtualizarInsumoBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.patch<InsumoDto>(`/estoque-insumos/${id}`, { body, schema: InsumoSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/estoque-insumos/movimentos: lanca entrada/saida/ajuste (insumo_id vai no corpo). */
export function useMovimentarInsumo() {
  const invalidar = useInvalidarRaiz()
  return useMutation<InsumoAplicado, Error, MovimentoBody>({
    mutationFn: (body) =>
      apiClient.post<InsumoAplicado>('/estoque-insumos/movimentos', {
        body,
        schema: MovimentoInsumoAplicadoSaida,
      }),
    onSettled: invalidar,
  })
}

/** GET /v1/estoque-insumos/:id/movimentos: ultimos movimentos do insumo (so quando habilitado). */
export function useMovimentosInsumo(insumoId: string | null, limite = 20) {
  return useQuery({
    queryKey: [RAIZ, 'insumos', 'movimentos', insumoId, limite],
    enabled: Boolean(insumoId),
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof MovimentoInsumoListaSaida>>(
        `/estoque-insumos/${insumoId}/movimentos`,
        { schema: MovimentoInsumoListaSaida, query: { limite }, signal },
      ),
    select: (d): MovimentoInsumoDto[] => d.itens,
  })
}

// ------------------------------------------------------------ itens do cardapio
// GET /v1/cardapio (mesma rota REST que o modulo cardapio consome; aqui so para popular o
// seletor de "de qual item e a ficha"). "Modulo nao importa modulo" vale para import de codigo:
// aqui e chamada HTTP + contrato _generated compartilhado, nao import do slice cardapio. A arvore
// resolvida e achatada em { id, nome, categoria }; so itens ativos entram no seletor.
export function useItensCardapio() {
  return useQuery({
    queryKey: ['cardapio', 'itens-para-ficha'],
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof CardapioResolvidoSaida>>('/cardapio', {
        schema: CardapioResolvidoSaida,
        signal,
      }),
    select: (d): ItemCardapioResumo[] =>
      d.categorias.flatMap((c) =>
        c.itens
          .filter((i) => i.ativo)
          .map((i) => ({ id: i.id, nome: i.nome, categoria: c.nome })),
      ),
  })
}

// ------------------------------------------------------------ ficha tecnica
/** GET /v1/ficha-tecnica/itens/:itemId: lista de insumos que 1 unidade do item consome. */
export function useFichaTecnica(itemId: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'ficha', itemId],
    enabled: Boolean(itemId),
    queryFn: ({ signal }) =>
      apiClient.get<FichaTecnica>(`/ficha-tecnica/itens/${itemId}`, {
        schema: FichaTecnicaSaida,
        signal,
      }),
  })
}

/** PUT /v1/ficha-tecnica/itens/:itemId: substitui a ficha inteira (lista vazia zera). */
export function useDefinirFichaTecnica() {
  const qc = useQueryClient()
  return useMutation<FichaTecnica, Error, { itemId: string; body: FichaBody }>({
    mutationFn: ({ itemId, body }) =>
      apiClient.put<FichaTecnica>(`/ficha-tecnica/itens/${itemId}`, { body, schema: FichaTecnicaSaida }),
    onSettled: (_data, _err, { itemId }) =>
      void qc.invalidateQueries({ queryKey: [RAIZ, 'ficha', itemId] }),
  })
}

// ------------------------------------------------------------ estoque por item
/** GET /v1/estoque-itens?todos=true: todos os itens do cardápio, com ou sem controle de estoque. */
export function useItensEstoque() {
  return useQuery({
    queryKey: [RAIZ, 'itens'],
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof EstoqueListaSaida>>('/estoque-itens', {
        schema: EstoqueListaSaida,
        query: { todos: 'true' },
        signal,
      }),
    select: (d) => d.itens,
  })
}

/** PATCH /v1/estoque-itens/:id/controle: liga ou desliga o controle e fixa a contagem do item. */
export function useDefinirControleItem() {
  const qc = useQueryClient()
  return useMutation<EstoqueItemDto, Error, { id: string; controla_estoque: boolean; quantidade_disponivel?: number | null }>({
    mutationFn: ({ id, ...body }) =>
      apiClient.patch<EstoqueItemDto>(`/estoque-itens/${id}/controle`, { body, schema: EstoqueItemSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ, 'itens'] }),
  })
}
