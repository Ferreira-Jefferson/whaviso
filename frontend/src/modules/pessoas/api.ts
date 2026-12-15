// Camada de dados do modulo pessoas: chamadas a `api` REST + hooks TanStack Query.
// Estado de servidor 100% via React Query; dados so pelo apiClient (nunca supabase.from).
// A loja ativa vai no header x-loja-id (nunca no corpo). Este modulo NUNCA importa outro
// modulo. Raiz de cache ['pessoas']. Contratos: @/shared/contracts/_generated/pessoas.
//
// Mapa REAL do backend (backend/apps/api/src/modules/pessoas/routes.ts, prefixo /v1/pessoas):
//   GET   /pessoas                        lista { itens } (query: incluir_inativos=true|false)
//   POST  /pessoas                        cria pessoa -> PessoaSaida (201)
//   GET   /pessoas/:id                    detalhe { ...pessoa, escalas[] }
//   PATCH /pessoas/:id                    edita (nome/cargo/telefone/observacoes/ativo) -> PessoaSaida
//   GET   /pessoas/cargos                 lista cargos { itens }
//   POST  /pessoas/cargos                 cria cargo -> CargoSaida (201)
//   PATCH /pessoas/cargos/:id             edita cargo (nome/ativo) -> CargoSaida
//   POST  /pessoas/:id/escalas            cria linha de escala -> EscalaSaida (201)
//   PATCH /pessoas/escalas/:id            edita escala -> EscalaSaida
//   POST  /pessoas/escalas/:id/desativar  desativa escala -> EscalaSaida
// PII: o telefone da pessoa sai MASCARADO (telefone_mascarado). Dono/gerente tocam em "Mostrar
// número" para ligar: a tela chama POST /:id/telefone/revelar (auditado, no-store) e o número
// fica só no componente, nunca no cache.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from 'zod'
import { apiClient } from '@/shared/api_client'
import {
  MotoboyContaListaSaida,
  type MotoboyContaSaida,
} from '@/shared/contracts/_generated/motoboys_conta'
import {
  CargoListaSaida,
  CargoSaida,
  EscalaSaida,
  PessoaDetalheSaida,
  PessoaEntregaSaida,
  PessoaListaSaida,
  PessoaSaida,
  PessoaTelefoneSaida,
  type CargoNovo,
  type CargoPatch,
  type EscalaNova,
  type EscalaPatch,
  type PessoaEntregaDto,
  type PessoaEntregaNova,
  type PessoaNova,
  type PessoaPatch,
} from '@/shared/contracts/_generated/pessoas'

export const RAIZ = 'pessoas'

export type Pessoa = z.infer<typeof PessoaSaida>
export type PessoaDetalhe = z.infer<typeof PessoaDetalheSaida>
export type Cargo = z.infer<typeof CargoSaida>
export type Escala = z.infer<typeof EscalaSaida>
export type Entrega = PessoaEntregaDto
type PessoaLista = z.infer<typeof PessoaListaSaida>
type CargoLista = z.infer<typeof CargoListaSaida>

// ---------------------------------------------------------------------------------------------
// Pessoas
// ---------------------------------------------------------------------------------------------

/** GET /v1/pessoas: equipe da loja ativa. `incluirInativos` traz tambem as arquivadas. */
/** POST /v1/pessoas/:id/telefone/revelar: telefone em claro (dono/gerente). Fora do cache. */
export async function revelarTelefonePessoa(id: string): Promise<string> {
  const r = await apiClient.post<z.infer<typeof PessoaTelefoneSaida>>(`/pessoas/${id}/telefone/revelar`, {
    schema: PessoaTelefoneSaida,
  })
  return r.telefone
}

export function usePessoas(incluirInativos: boolean) {
  return useQuery({
    queryKey: [RAIZ, 'lista', incluirInativos],
    queryFn: ({ signal }) =>
      apiClient.get<PessoaLista>('/pessoas', {
        query: { incluir_inativos: incluirInativos ? 'true' : undefined },
        schema: PessoaListaSaida,
        signal,
      }),
  })
}

/** GET /v1/pessoas/:id: detalhe com as escalas (so quando ha um id selecionado). */
export function usePessoaDetalhe(id: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'detalhe', id],
    enabled: id != null,
    queryFn: ({ signal }) =>
      apiClient.get<PessoaDetalhe>(`/pessoas/${id}`, { schema: PessoaDetalheSaida, signal }),
  })
}

/** POST /v1/pessoas: cadastra uma pessoa. Invalida a raiz. */
export function useCriarPessoa() {
  const qc = useQueryClient()
  return useMutation<Pessoa, Error, PessoaNova>({
    mutationFn: (body) => apiClient.post<Pessoa>('/pessoas', { body, schema: PessoaSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

/** PATCH /v1/pessoas/:id: edita campos (ou arquiva/reativa com `ativo`). Invalida a raiz. */
export function useAtualizarPessoa() {
  const qc = useQueryClient()
  return useMutation<Pessoa, Error, { id: string; patch: PessoaPatch }>({
    mutationFn: ({ id, patch }) =>
      apiClient.patch<Pessoa>(`/pessoas/${id}`, { body: patch, schema: PessoaSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

// ---------------------------------------------------------------------------------------------
// Dados de entrega (so para a pessoa de cargo motoboy; grava a tabela motoboys)
// ---------------------------------------------------------------------------------------------

/** PUT /v1/pessoas/:id/entrega: upsert de veiculo/placa/Pix/regime. Invalida a raiz (detalhe). */
export function useDefinirEntrega() {
  const qc = useQueryClient()
  return useMutation<Entrega, Error, { id: string; body: PessoaEntregaNova }>({
    mutationFn: ({ id, body }) =>
      apiClient.put<Entrega>(`/pessoas/${id}/entrega`, { body, schema: PessoaEntregaSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

// ---------------------------------------------------------------------------------------------
// Cargos (funcoes)
// ---------------------------------------------------------------------------------------------

/** GET /v1/pessoas/cargos: cargos visiveis a loja (presets da plataforma + cargos proprios). */
export function useCargos() {
  return useQuery({
    queryKey: [RAIZ, 'cargos'],
    queryFn: ({ signal }) =>
      apiClient.get<CargoLista>('/pessoas/cargos', { schema: CargoListaSaida, signal }),
  })
}

/** POST /v1/pessoas/cargos: cria um cargo proprio da loja. Invalida a raiz. */
export function useCriarCargo() {
  const qc = useQueryClient()
  return useMutation<Cargo, Error, CargoNovo>({
    mutationFn: (body) => apiClient.post<Cargo>('/pessoas/cargos', { body, schema: CargoSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

/** PATCH /v1/pessoas/cargos/:id: renomeia ou arquiva/reativa um cargo proprio. Invalida a raiz. */
export function useAtualizarCargo() {
  const qc = useQueryClient()
  return useMutation<Cargo, Error, { id: string; patch: CargoPatch }>({
    mutationFn: ({ id, patch }) =>
      apiClient.patch<Cargo>(`/pessoas/cargos/${id}`, { body: patch, schema: CargoSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

// ---------------------------------------------------------------------------------------------
// Escalas (dias + horarios que a pessoa trabalha)
// ---------------------------------------------------------------------------------------------

/** POST /v1/pessoas/:id/escalas: adiciona uma linha de escala. Invalida a raiz (lista + detalhe). */
export function useCriarEscala() {
  const qc = useQueryClient()
  return useMutation<Escala, Error, { pessoaId: string; body: EscalaNova }>({
    mutationFn: ({ pessoaId, body }) =>
      apiClient.post<Escala>(`/pessoas/${pessoaId}/escalas`, { body, schema: EscalaSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

/** PATCH /v1/pessoas/escalas/:id: edita uma linha de escala. Invalida a raiz. */
export function useAtualizarEscala() {
  const qc = useQueryClient()
  return useMutation<Escala, Error, { id: string; patch: EscalaPatch }>({
    mutationFn: ({ id, patch }) =>
      apiClient.patch<Escala>(`/pessoas/escalas/${id}`, { body: patch, schema: EscalaSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

/** POST /v1/pessoas/escalas/:id/desativar: remove uma linha da escala. Invalida a raiz. */
export function useDesativarEscala() {
  const qc = useQueryClient()
  return useMutation<Escala, Error, { id: string }>({
    mutationFn: ({ id }) =>
      apiClient.post<Escala>(`/pessoas/escalas/${id}/desativar`, { schema: EscalaSaida }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

// --- Motoboy que já existe na conta (outra loja) ---
// Telefone é cifrado com IV aleatório, então o critério de "parecido" é o nome (sem acento nem
// caixa) entre os motoboys da conta, em qualquer loja (inclusive esta). A lista vem de
// GET /v1/motoboys-conta (rota do módulo motoboys_conta, sem importar o módulo).
const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

/** Motoboy da conta com o mesmo nome. `nestaLoja`: já atende na loja onde se cadastra. */
export type MotoboyParecido = MotoboyContaSaida & { nestaLoja: boolean }

export function useBuscarMotoboyParecido() {
  const qc = useQueryClient()
  return async (nome: string, lojaId: string): Promise<MotoboyParecido[]> => {
    const lista = await qc.fetchQuery({
      queryKey: ['motoboys-conta', 'lista-para-pessoas'],
      queryFn: ({ signal }) => apiClient.get<z.infer<typeof MotoboyContaListaSaida>>('/motoboys-conta', { schema: MotoboyContaListaSaida, signal }),
      staleTime: 0,
    })
    const alvo = semAcento(nome)
    return lista.itens
      .filter((m) => semAcento(m.nome) === alvo)
      .map((m) => ({ ...m, nestaLoja: m.lojas.some((l) => l.loja_id === lojaId && l.ativo) }))
  }
}

/** POST /v1/motoboys-conta/:id/lojas: usa o cadastro existente e marca esta loja. */
export function useUsarMotoboyExistente() {
  const qc = useQueryClient()
  return useMutation<unknown, Error, { grupoId: string; lojaId: string }>({
    mutationFn: ({ grupoId, lojaId }) =>
      apiClient.post(`/motoboys-conta/${grupoId}/lojas`, {
        body: { loja_destino_id: lojaId },
        schema: MotoboyContaListaSaida,
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
      void qc.invalidateQueries({ queryKey: ['motoboys-conta'] })
      void qc.invalidateQueries({ queryKey: ['despacho'] })
    },
  })
}
