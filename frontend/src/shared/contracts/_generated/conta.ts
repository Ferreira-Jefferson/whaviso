// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/conta.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo conta (fonte unica; o codegen reemite para o front).
// Schemas Zod estritos (SEC-081): z.strictObject, tamanhos e enums fechados.
// O enum de papel e o do kernel (`dono|gerente|atendente`): nunca contem operador/admin (SEC-041).
import { z } from 'zod'
import { papelMembro } from './enums'
import { UuidSchema, DataHoraIso } from './primitivos'

const uuid = UuidSchema
const dataHora = DataHoraIso
const nome = z.string().trim().min(1).max(120)

export const ContaCriarEntrada = z.strictObject({ nome })
export const ContaAtualizarEntrada = z.strictObject({ nome })
export const ContaSaida = z.strictObject({
  id: uuid,
  nome: z.string(),
  criado_em: dataHora,
})

export const MembroSaida = z.strictObject({
  id: uuid,
  user_id: uuid,
  loja_id: uuid.nullable(),
  papel: papelMembro,
  ativo: z.boolean(),
  criado_em: dataHora,
  /** E-mail do login (Auth). null se o usuario nao tem e-mail. */
  email: z.string().nullable(),
  /** Nome do perfil do login (Google/Auth), gravado no aceite do convite. null se o login não tem nome. */
  nome: z.string().nullable(),
})
export const MembrosSaida = z.strictObject({ membros: z.array(MembroSaida) })

export const MembroPapelAtualizarEntrada = z
  .strictObject({ papel: papelMembro.optional(), ativo: z.boolean().optional() })
  .refine((v) => v.papel !== undefined || v.ativo !== undefined, {
    message: 'Informe papel e/ou ativo',
  })

export const ConviteCriarEntrada = z.strictObject({
  papel: papelMembro,
  /**
   * Loja do convite; null/ausente = todas as lojas da conta. O nome nao e `loja_id` porque o
   * api_client do front recusa `loja_id` no corpo (a loja ativa vai no header x-loja-id).
   */
  loja_destino_id: uuid.nullable().optional(),
  /** E-mail de quem recebe o convite: libera o login e amarra o aceite a este e-mail. */
  email: z.string().trim().toLowerCase().email().max(254).optional(),
})
export const ConviteSaida = z.strictObject({
  id: uuid,
  loja_id: uuid.nullable(),
  email: z.string().nullable(),
  papel: papelMembro,
  expira_em: dataHora,
  criado_em: dataHora,
  /** So na criacao, uma unica vez. */
  link: z.string().optional(),
})
export const ConvitesSaida = z.strictObject({ convites: z.array(ConviteSaida) })

export const ConviteAceitarEntrada = z.strictObject({
  token: z
    .string()
    .min(16)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/),
})
export const ConviteAceitarSaida = z.strictObject({
  membro_id: uuid,
  conta_id: uuid,
  loja_id: uuid.nullable(),
  papel: papelMembro,
})

export type ContaCriarEntradaT = z.infer<typeof ContaCriarEntrada>
export type MembroPapelAtualizarEntradaT = z.infer<typeof MembroPapelAtualizarEntrada>
export type ConviteCriarEntradaT = z.infer<typeof ConviteCriarEntrada>
