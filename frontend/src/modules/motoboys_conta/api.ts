// Camada de dados do motoboy da conta: uma pessoa de entrega que atende várias lojas da mesma
// conta. Raiz de cache ['motoboys-conta']. Este módulo NUNCA importa outro módulo.
//   GET  /motoboys-conta                         lista { itens, lojas }
//   POST /motoboys-conta/:id/lojas               marca mais uma loja ({ loja_destino_id })
//   POST /motoboys-conta/:id/unir                une um cadastro duplicado ({ outro_id })
//   POST /motoboys-conta/:id/lojas/:lojaId/separar  tira a pessoa de uma loja
// Toda escrita devolve a lista nova. O acerto e o histórico continuam por loja.
import type { z } from 'zod'
import type { PessoaDto } from '@/shared/contracts/_generated/pessoas'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  AcertoContaSaida,
  MotoboyLinkCriadoSaida,
  MotoboyLinkListaSaida,
  MotoboyLinkPublicoSaida,
  type AcertoContaDto,
  type MotoboyLinkCriadoDto,
  type MotoboyLinkItemDto,
  type MotoboyLinkPublicoDto,
} from '@/shared/contracts/_generated/contas_pagar'
import {
  CargoListaSaida,
  PessoaDetalheSaida,
  PessoaEntregaSaida,
  PessoaSaida,
  PessoaTelefoneSaida,
  
} from '@/shared/contracts/_generated/pessoas'
import type { TipoVeiculo } from '@/shared/contracts/_generated/enums'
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

/** Desativa o motoboy numa loja (não apaga): some do despacho, fica no histórico e no acerto. */
export function useDesativar() {
  return useEscrita<{ id: string; lojaId: string }>(({ id, lojaId }) =>
    apiClient.post<MotoboyContaListaSaida>(`/motoboys-conta/${id}/lojas/${lojaId}/desativar`, {
      body: {},
      schema: MotoboyContaListaSaida,
    }),
  )
}

export function useReativar() {
  return useEscrita<{ id: string; lojaId: string }>(({ id, lojaId }) =>
    apiClient.post<MotoboyContaListaSaida>(`/motoboys-conta/${id}/lojas/${lojaId}/reativar`, {
      body: {},
      schema: MotoboyContaListaSaida,
    }),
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

/**
 * GET /contas-pagar/acertos/conta?de=&ate=: quanto se deve a cada motoboy no período, somando as
 * lojas da conta. Só leitura. Quem não tem permissão de contas a pagar recebe 403 e a tela esconde o bloco.
 */
export function useAcertoDevido(de: string, ate: string) {
  return useQuery({
    queryKey: [RAIZ, 'acerto', de, ate],
    retry: false,
    queryFn: ({ signal }) =>
      apiClient.get<AcertoContaDto>('/contas-pagar/acertos/conta', {
        query: { de, ate },
        schema: AcertoContaSaida,
        signal,
      }),
  })
}

// Cadastro e edição do motoboy sem sair desta tela. Usa as rotas de /pessoas da loja escolhida
// (override `lojaId`, o header x-loja-id desta chamada), porque o motoboy é uma pessoa com cargo motoboy.
// Pix, regime de pagamento e escala seguem na tela Pessoas.

/** GET /pessoas/:id da loja informada: nome, telefone mascarado e dados de entrega atuais. */
export function useDetalheMotoboy(pessoaId: string | null, lojaId: string | null) {
  return useQuery({
    queryKey: [RAIZ, 'detalhe', pessoaId, lojaId],
    enabled: pessoaId != null && lojaId != null,
    queryFn: ({ signal }) =>
      apiClient.get<PessoaDetalheDto>(`/pessoas/${pessoaId}`, {
        schema: PessoaDetalheSaida,
        lojaId: lojaId!,
        signal,
      }),
  })
}

/** POST /pessoas/:id/telefone/revelar na loja informada: telefone em claro (dono/gerente). Fora do cache. */
export async function revelarTelefoneMotoboy(pessoaId: string, lojaId: string): Promise<string> {
  const r = await apiClient.post<z.infer<typeof PessoaTelefoneSaida>>(`/pessoas/${pessoaId}/telefone/revelar`, {
    schema: PessoaTelefoneSaida,
    lojaId,
  })
  return r.telefone
}

export type PessoaDetalheDto = z.infer<typeof PessoaDetalheSaida>

export interface MotoboyForm {
  lojaId: string
  /** null = cadastro novo. */
  pessoaId: string | null
  nome: string
  /** Telefone novo em E.164; null = não mexer (edição) ou sem telefone (cadastro). */
  telefone: string | null
  veiculo: TipoVeiculo
  placa: string
  /** Detalhe atual (edição): mantém regime e valor fixo ao salvar a entrega. */
  atual: PessoaDetalheDto | null
}

async function salvarMotoboy(f: MotoboyForm): Promise<void> {
  const loja = { lojaId: f.lojaId }
  let pessoaId = f.pessoaId
  if (pessoaId == null) {
    const cargos = await apiClient.get<z.infer<typeof CargoListaSaida>>('/pessoas/cargos', { schema: CargoListaSaida, ...loja })
    const cargo = cargos.itens.find((c) => c.chave === 'motoboy')
    if (!cargo) throw new Error('O cargo Motoboy não foi encontrado nesta loja.')
    const nova = await apiClient.post<PessoaDto>('/pessoas', {
      body: { nome: f.nome, cargo_id: cargo.id, ...(f.telefone ? { telefone: f.telefone } : {}) },
      schema: PessoaSaida,
      ...loja,
    })
    pessoaId = nova.id
  } else {
    const patch: { nome?: string; telefone?: string } = {}
    if (f.atual && f.nome !== f.atual.nome) patch.nome = f.nome
    if (f.telefone) patch.telefone = f.telefone
    if (Object.keys(patch).length > 0) {
      await apiClient.patch<PessoaDto>(`/pessoas/${pessoaId}`, { body: patch, schema: PessoaSaida, ...loja })
    }
  }
  const entrega = f.atual?.entrega ?? null
  const placa = f.placa.trim()
  await apiClient.put(`/pessoas/${pessoaId}/entrega`, {
    body: {
      veiculo: f.veiculo,
      regime_pagamento: entrega?.regime_pagamento ?? 'por_entrega',
      periodicidade_fixo: entrega?.periodicidade_fixo ?? 'dia',
      valor_fixo_centavos: entrega?.valor_fixo_centavos ?? 0,
      // Placa: ausente mantém, null limpa, valor troca.
      ...(placa !== (entrega?.placa ?? '') ? { placa: placa === '' ? null : placa } : {}),
    },
    schema: PessoaEntregaSaida,
    ...loja,
  })
}

export function useSalvarMotoboy() {
  const qc = useQueryClient()
  return useMutation<void, Error, MotoboyForm>({
    mutationFn: salvarMotoboy,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [RAIZ] })
      void qc.invalidateQueries({ queryKey: ['despacho'] })
      void qc.invalidateQueries({ queryKey: ['pessoas'] })
    },
  })
}

// ---------------------------------------------------------------------------------------------
// Link só de leitura do motoboy (ele não tem login). O token claro só vem na criação.
// ---------------------------------------------------------------------------------------------

export type { MotoboyLinkCriadoDto, MotoboyLinkItemDto, MotoboyLinkPublicoDto }

/** GET /contas-pagar/motoboy-links: links do motoboy (a pessoa) na loja informada. Sem o token. */
export function useLinksMotoboy(pessoaId: string, lojaId: string) {
  return useQuery({
    queryKey: [RAIZ, 'links', pessoaId, lojaId],
    queryFn: ({ signal }) =>
      apiClient.get<z.infer<typeof MotoboyLinkListaSaida>>('/contas-pagar/motoboy-links', {
        query: { motoboy_id: pessoaId },
        schema: MotoboyLinkListaSaida,
        lojaId,
        signal,
      }),
  })
}

/** POST /contas-pagar/motoboy-links: gera um link novo. O token volta só nesta resposta. */
export function useGerarLinkMotoboy(pessoaId: string, lojaId: string) {
  const qc = useQueryClient()
  return useMutation<MotoboyLinkCriadoDto, Error, { validadeDias: number }>({
    mutationFn: ({ validadeDias }) =>
      apiClient.post<MotoboyLinkCriadoDto>('/contas-pagar/motoboy-links', {
        body: { motoboy_id: pessoaId, validade_dias: validadeDias },
        schema: MotoboyLinkCriadoSaida,
        lojaId,
      }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ, 'links', pessoaId, lojaId] }),
  })
}

/** POST /contas-pagar/motoboy-links/:id/revogar: o link deixa de abrir. */
export function useRevogarLinkMotoboy(pessoaId: string, lojaId: string) {
  const qc = useQueryClient()
  return useMutation<unknown, Error, string>({
    mutationFn: (id) => apiClient.post(`/contas-pagar/motoboy-links/${id}/revogar`, { lojaId }),
    onSettled: () => void qc.invalidateQueries({ queryKey: [RAIZ, 'links', pessoaId, lojaId] }),
  })
}

/** GET /contas-pagar/motoboy-publico/:token: página do motoboy. Rota pública (sem login nem loja). */
export function useLinkPublico(token: string) {
  return useQuery({
    queryKey: ['motoboy-publico', token],
    retry: false,
    queryFn: ({ signal }) =>
      apiClient.get<MotoboyLinkPublicoDto>(`/contas-pagar/motoboy-publico/${encodeURIComponent(token)}`, {
        schema: MotoboyLinkPublicoSaida,
        publico: true,
        signal,
      }),
  })
}
