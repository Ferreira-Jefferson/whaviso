// Camada de dados do salao (mesas + comandas). Raiz de cache ['salao']: toda mutacao
// invalida a raiz, entao a grade de mesas e o detalhe da comanda aberta recarregam juntos.
// Dados so pelo api_client; a loja ativa vai no header x-loja-id (nunca no corpo).
// Contratos: @/shared/contracts/_generated/salao (nao redefinir). Preco NUNCA entra no
// corpo: o servidor calcula a partir do cardapio (snapshot). Dinheiro em centavos.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import {
  ComandaAbrirEntrada,
  ComandaFecharEntrada,
  ComandaItemEntrada,
  ComandaSaida,
  MesaAtualizarEntrada,
  MesaCriarEntrada,
  MesaListaSaida,
  MesaLoteEntrada,
  MesaSaida,
  type ComandaSaida as Comanda,
  type MesaSaida as Mesa,
} from '@/shared/contracts/_generated/salao'
import { CardapioResolvidoSaida, type GrupoResolvido } from '@/shared/contracts/_generated/cardapio'

export const RAIZ = 'salao'

// Corpos das mutacoes: inferidos da entrada dos schemas (defaults/optionals preservados).
type CriarMesaBody = z.input<typeof MesaCriarEntrada>
type CriarMesasLoteBody = z.input<typeof MesaLoteEntrada>
type AtualizarMesaBody = z.input<typeof MesaAtualizarEntrada>
type AbrirComandaBody = z.input<typeof ComandaAbrirEntrada>
type LancarItemBody = z.input<typeof ComandaItemEntrada>
type FecharComandaBody = z.input<typeof ComandaFecharEntrada>

type ListaMesas = z.infer<typeof MesaListaSaida>

function useInvalidarRaiz() {
  const qc = useQueryClient()
  return () => void qc.invalidateQueries({ queryKey: [RAIZ] })
}

// ------------------------------------------------------------------ leitura
/** GET /v1/salao/mesas: mesas da loja + a comanda aberta de cada uma (se houver). */
export function useMesas() {
  return useQuery({
    queryKey: [RAIZ, 'mesas'],
    queryFn: ({ signal }) =>
      apiClient.get<ListaMesas>('/salao/mesas', { schema: MesaListaSaida, signal }),
    select: (d) => d.itens,
  })
}

/** GET /v1/salao/comandas/:id: detalhe da comanda (itens lancados + total). */
export function useComanda(id: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'comanda', id],
    enabled: id != null,
    queryFn: ({ signal }) =>
      apiClient.get<Comanda>(`/salao/comandas/${id}`, { schema: ComandaSaida, signal }),
  })
}

/** Item do cardapio achatado para o seletor de lancamento (so os campos que a UI usa). */
export interface ItemCardapioResumo {
  id: string
  nome: string
  preco_centavos: number
  categoria: string
  /** Vendável agora (dia/horário da categoria e do item). Item ativo e fora do dia vem false. */
  pedivel: boolean
  /** Grupos de opções do item (ex.: Arroz do Temaki), já com a herança da categoria. */
  grupos: GrupoResolvido[]
}

/**
 * GET /v1/cardapio: le a arvore do cardapio (chamada HTTP, nao import de modulo) e achata
 * categorias -> itens numa lista dos itens DISPONIVEIS, para o seletor do LancarItemDialog.
 * O preco segue vindo do servidor no lancamento; aqui o preco e so apresentacao no seletor.
 */
export function useItensCardapio() {
  return useQuery({
    queryKey: ['cardapio', 'arvore'],
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof CardapioResolvidoSaida>>('/cardapio', {
        schema: CardapioResolvidoSaida,
        signal,
      }),
    select: (d): ItemCardapioResumo[] =>
      d.categorias.flatMap((cat) =>
        cat.itens
          .filter((item) => item.disponivel)
          .map((item) => ({
            id: item.id,
            nome: item.nome,
            preco_centavos: item.preco_centavos,
            categoria: cat.nome,
            pedivel: item.pedivel,
            grupos: item.grupos,
          })),
      ),
  })
}

// -------------------------------------------------------------------- mesas
export function useCriarMesa() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Mesa, Error, CriarMesaBody>({
    mutationFn: (body) => apiClient.post<Mesa>('/salao/mesas', { body, schema: MesaSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/salao/mesas/lote: cria várias mesas numeradas ("Mesa 1" a "Mesa 10") de uma vez. */
export function useCriarMesasEmLote() {
  const invalidar = useInvalidarRaiz()
  return useMutation<ListaMesas, Error, CriarMesasLoteBody>({
    mutationFn: (body) => apiClient.post<ListaMesas>('/salao/mesas/lote', { body, schema: MesaListaSaida }),
    onSettled: invalidar,
  })
}

export function useAtualizarMesa() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Mesa, Error, { id: string; body: AtualizarMesaBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.patch<Mesa>(`/salao/mesas/${id}`, { body, schema: MesaSaida }),
    onSettled: invalidar,
  })
}

// ----------------------------------------------------------------- comandas
/** POST /v1/salao/comandas: abre uma comanda numa mesa livre. Devolve a comanda nova. */
export function useAbrirComanda() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Comanda, Error, AbrirComandaBody>({
    mutationFn: (body) => apiClient.post<Comanda>('/salao/comandas', { body, schema: ComandaSaida }),
    onSettled: invalidar,
  })
}

/** POST /v1/salao/comandas/:id/itens: lanca um item (por item_id + quantidade). */
export function useLancarItem() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Comanda, Error, { id: string; body: LancarItemBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.post<Comanda>(`/salao/comandas/${id}/itens`, { body, schema: ComandaSaida }),
    onSettled: invalidar,
  })
}

/**
 * POST /v1/salao/comandas/:id/fechar: encerra a comanda (mesa volta a ficar livre). O recebimento
 * entra no caixa aberto na forma de pagamento informada (historia 07, regra 6).
 */
export function useFecharComanda() {
  const invalidar = useInvalidarRaiz()
  return useMutation<Comanda, Error, { id: string; body: FecharComandaBody }>({
    mutationFn: ({ id, body }) =>
      apiClient.post<Comanda>(`/salao/comandas/${id}/fechar`, { body, schema: ComandaSaida }),
    onSettled: invalidar,
  })
}
