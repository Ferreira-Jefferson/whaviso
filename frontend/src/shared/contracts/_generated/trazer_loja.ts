// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/trazer_loja.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Trazer cadastro de outra loja da MESMA conta (cardápio, zonas de entrega, motoboys, funcionários).
// O destino é sempre a loja ativa (header x-loja-id). Só cadastro: pedido, venda, caixa e acerto
// nunca são copiados. O que já existe no destino fica como está e entra em `ignorados`.
import { z } from 'zod'
import { UuidSchema } from './primitivos'

/** `loja_origem_id`, não `loja_id`: o api_client do front recusa `loja_id` no corpo. */
export const TrazerDeLojaEntrada = z.strictObject({ loja_origem_id: UuidSchema })
export type TrazerDeLojaEntrada = z.infer<typeof TrazerDeLojaEntrada>

export const TrazerDeLojaSaida = z.strictObject({
  copiados: z.number().int().nonnegative(),
  ignorados: z.number().int().nonnegative(),
})
export type TrazerDeLojaSaida = z.infer<typeof TrazerDeLojaSaida>
