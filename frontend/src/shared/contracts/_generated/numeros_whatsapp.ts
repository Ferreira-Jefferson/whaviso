// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/numeros_whatsapp.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo numeros_whatsapp (fonte unica; o codegen reemite para o front).
// Schemas Zod estritos da borda (SEC-081): z.strictObject, tamanhos e enums fechados.
//
// IMPORTANTE (segredo): nenhum schema de SAIDA carrega `token` nem o numero em claro.
// `numeroSaida` so expoe metadados nao sensiveis (SEC-020).
//
// A loja efetiva vem do ESCOPO (header `x-loja-id` resolvido pelo kernel), nunca do corpo
// (SEC-002). Por isso `loja_id` NAO entra no corpo de entrada: `strictObject` rejeita a
// chave se o cliente tentar injeta-la.
import { z } from 'zod'
import { statusNumero } from './enums'
import { estadoNumero } from './numero_estado'

const TEXTO_META = z.string().min(1).max(200)

/**
 * Corpo de POST /numeros: conclusao do Embedded Signup. Sem `loja_id` (vem do escopo).
 * Os dois IDs sao opcionais: quem ja autorizou o app antes recebe o `code` sem o aviso do popup
 * com os IDs. Sem eles, a api descobre o numero pelo token (so aceita se houver um unico numero).
 */
export const numeroConectarEntrada = z.strictObject({
  codigo: z.string().min(1).max(2048), // code do Embedded Signup; nunca logado
  waba_id: TEXTO_META.optional(),
  phone_number_id: TEXTO_META.optional(),
  // redirect_uri que o popup do SDK usou (URL do xd_arbiter da Meta, com query e fragmento).
  // A troca do code precisa do valor identico; a api so aceita host da Meta ou do proprio app.
  redirect_uri: z.string().url().max(2048).optional(),
})
export type NumeroConectarEntrada = z.infer<typeof numeroConectarEntrada>

/** Corpo de POST /numeros/:id/reconectar: novo code para rotacionar o token. */
export const numeroReconectarEntrada = z.strictObject({
  codigo: z.string().min(1).max(2048),
  // redirect_uri que o popup do SDK usou (URL do xd_arbiter da Meta, com query e fragmento).
  // A troca do code precisa do valor identico; a api so aceita host da Meta ou do proprio app.
  redirect_uri: z.string().url().max(2048).optional(),
})
export type NumeroReconectarEntrada = z.infer<typeof numeroReconectarEntrada>

/** Corpo de PATCH /numeros/:id/status. */
export const numeroStatusEntrada = z.strictObject({
  acao: z.enum(['pausar', 'reativar', 'remover']),
  /** Por que o número pausa. O console exige na pausa; reativar e remover ignoram. */
  motivo: z.string().trim().min(3).max(200).optional(),
})
export type NumeroStatusEntrada = z.infer<typeof numeroStatusEntrada>

/** SAIDA publica: metadados do numero. SEM token e SEM numero em claro. */
export const numeroSaida = z.strictObject({
  id: z.uuid(),
  loja_id: z.uuid(),
  phone_number_id: z.string(),
  waba_id: z.string(),
  status: statusNumero,
  verificado: z.boolean(),
  /** Estado ja resolvido pela api (codigo, rotulo, tom); o front so mostra. */
  estado: estadoNumero,
  criado_em: z.string(), // ISO (timestamptz serializado)
  /** Rastro da pausa; todos nulos enquanto o número não está pausado. */
  pausado_motivo: z.string().nullable(),
  pausado_por: z.string().nullable(),
  pausado_em: z.string().nullable(), // ISO
})
export type NumeroSaida = z.infer<typeof numeroSaida>

/** Lista de numeros da loja ativa. */
export const listaNumerosSaida = z.strictObject({
  numeros: z.array(numeroSaida),
})
export type ListaNumerosSaida = z.infer<typeof listaNumerosSaida>
