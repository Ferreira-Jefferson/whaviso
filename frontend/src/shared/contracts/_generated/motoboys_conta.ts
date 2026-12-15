// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/motoboys_conta.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos do motoboy da conta: uma pessoa de entrega que atende varias lojas da MESMA conta.
// Cada loja guarda a sua linha (historico, acerto e regime por loja); o grupo une as linhas.
// Sem PII: nem telefone nem Pix saem aqui (so nome, veiculo e as lojas em que a pessoa roda).
import { z } from 'zod'
import { tipoVeiculo } from './enums'
import { UuidSchema } from './primitivos'

const Uuid = UuidSchema

/** Uma loja do grupo (so lojas que o usuario enxerga). */
export const MotoboyContaLoja = z.strictObject({
  loja_id: Uuid,
  loja_nome: z.string(),
  motoboy_id: Uuid,
  pessoa_id: Uuid.nullable(),
  ativo: z.boolean(),
  /** O usuario pode gerir pessoas nesta loja (decide se o botao de vincular/separar aparece). */
  pode_gerir: z.boolean(),
})
export type MotoboyContaLoja = z.infer<typeof MotoboyContaLoja>

export const MotoboyContaSaida = z.strictObject({
  id: Uuid,
  nome: z.string(),
  veiculo: tipoVeiculo,
  lojas: z.array(MotoboyContaLoja),
})
export type MotoboyContaSaida = z.infer<typeof MotoboyContaSaida>

/** Loja da conta que o usuario enxerga, para escolher onde o motoboy tambem atende. */
export const LojaDaContaSaida = z.strictObject({
  id: Uuid,
  nome: z.string(),
  pode_gerir: z.boolean(),
})

export const MotoboyContaListaSaida = z.strictObject({
  itens: z.array(MotoboyContaSaida),
  lojas: z.array(LojaDaContaSaida),
})
export type MotoboyContaListaSaida = z.infer<typeof MotoboyContaListaSaida>

/** Marca mais uma loja em que o motoboy atende. */
/** `loja_destino_id`, nao `loja_id`: o api_client do front recusa `loja_id` no corpo. */
export const MotoboyContaAtenderEntrada = z.strictObject({ loja_destino_id: Uuid })
export type MotoboyContaAtenderEntrada = z.infer<typeof MotoboyContaAtenderEntrada>

/** Une dois cadastros que sao a mesma pessoa: `outro_id` passa a fazer parte de `id` (da rota). */
export const MotoboyContaUnirEntrada = z.strictObject({ outro_id: Uuid })
export type MotoboyContaUnirEntrada = z.infer<typeof MotoboyContaUnirEntrada>
