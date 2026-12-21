// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/plataforma_lgpd.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo plataforma_lgpd (anonimizar o titular a pedido). Fonte unica; o
// codegen reemite para o front. So operador acessa. A operadora NAO le dado do cliente: ela informa
// so o telefone que o titular passou, e o servidor acha o titular pelo hash em todas as lojas.
import { z } from 'zod'

export const AnonimizarClienteEntrada = z.strictObject({
  /** Telefone do titular, como ele informou. Shape aqui; a validacao BR e do service (422). */
  telefone: z.string().trim().min(1).max(30),
  /** Por que anonimizar (ex.: "pedido do titular por e-mail"). Vai para o log sem dado pessoal. */
  motivo: z.string().trim().min(3).max(300),
})
export type AnonimizarClienteEntrada = z.infer<typeof AnonimizarClienteEntrada>

export const AnonimizarClienteSaida = z.strictObject({
  /** Em quantas lojas o titular foi anonimizado. */
  lojas_anonimizadas: z.number().int().positive(),
  enderecos_anonimizados: z.number().int().nonnegative(),
  pedidos_mantidos: z.number().int().nonnegative(),
})
export type AnonimizarClienteSaida = z.infer<typeof AnonimizarClienteSaida>
