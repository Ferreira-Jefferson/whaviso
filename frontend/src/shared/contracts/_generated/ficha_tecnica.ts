// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/ficha_tecnica.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo ficha_tecnica (fonte unica; o codegen reemite para o front).
// A ficha de um item e a lista de insumos que ele consome, com a quantidade por UMA unidade
// vendida. Quantidade e decimal (numeric(14,3) no banco), sempre positiva; nunca e dinheiro.
import { z } from 'zod'
import { UuidSchema } from './primitivos'

// Quantidade consumida por 1 unidade vendida do item. Positiva, teto defensivo, ate 3 casas
// (o banco e numeric(14,3)). Nao e centavos: e quantidade fisica de insumo (kg, un, L...).
export const FichaQuantidade = z
  .number()
  .positive('quantidade deve ser maior que zero')
  .max(100_000_000, 'quantidade acima do teto')

export const FichaLinhaEntrada = z.strictObject({
  insumo_id: UuidSchema,
  quantidade: FichaQuantidade,
})
export type FichaLinhaEntrada = z.infer<typeof FichaLinhaEntrada>

// Quanto uma opcao (ex.: tamanho 2 kg) gasta de insumo em relacao a ficha do item: 2 = o dobro.
// Sem multiplicador, a opcao vale 1 (a ficha vale como esta). Nao e dinheiro.
export const FichaMultiplicador = z
  .number()
  .positive('o multiplicador deve ser maior que zero')
  .max(1000, 'multiplicador acima do teto')

export const FichaMultiplicadorEntrada = z.strictObject({
  opcao_id: UuidSchema,
  multiplicador: FichaMultiplicador,
})
export type FichaMultiplicadorEntrada = z.infer<typeof FichaMultiplicadorEntrada>

// Definir/editar a ficha do item = a lista inteira de linhas (substitui a ficha vigente). Lista
// vazia zera a ficha (desativa todas as linhas). Insumo repetido na mesma lista e rejeitado.
export const FichaTecnicaEntrada = z
  .strictObject({
    linhas: z.array(FichaLinhaEntrada).max(200),
    // Opcional: ausente mantem os multiplicadores atuais; a lista inteira substitui (opcao que
    // nao esta na lista volta a valer 1).
    multiplicadores: z.array(FichaMultiplicadorEntrada).max(200).optional(),
  })
  .refine((o) => new Set(o.linhas.map((l) => l.insumo_id)).size === o.linhas.length, {
    message: 'insumo_id repetido na ficha',
    path: ['linhas'],
  })
  .refine((o) => new Set((o.multiplicadores ?? []).map((m) => m.opcao_id)).size === (o.multiplicadores ?? []).length, {
    message: 'opcao_id repetido nos multiplicadores',
    path: ['multiplicadores'],
  })
export type FichaTecnicaEntrada = z.infer<typeof FichaTecnicaEntrada>

// Custo em CENTAVOS (inteiro). `custo_unitario_centavos` e o custo do insumo por unidade dele
// (null = o dono ainda nao informou); `custo_centavos` = quantidade da linha x custo unitario.
export const FichaLinhaSaida = z.strictObject({
  insumo_id: UuidSchema,
  quantidade: z.number(),
  custo_unitario_centavos: z.number().int().nullable(),
  custo_centavos: z.number().int().nullable(),
})
// Uma opcao de tamanho do item com o custo e o lucro de UMA unidade vendida nessa opcao:
// preco = preco do item + preco da opcao; custo = custo da ficha x multiplicador.
export const FichaTamanhoSaida = z.strictObject({
  opcao_id: UuidSchema,
  grupo_nome: z.string(),
  nome: z.string(),
  preco_opcao_centavos: z.number().int(),
  multiplicador: z.number(),
  preco_centavos: z.number().int(),
  custo_centavos: z.number().int(),
  lucro_centavos: z.number().int().nullable(),
  margem_percentual: z.number().nullable(),
})
export type FichaTamanhoSaida = z.infer<typeof FichaTamanhoSaida>

// `custo_total_centavos` soma so as linhas com custo; `insumos_sem_custo` conta as que ficaram de
// fora (custo parcial). `margem_*` e null quando a ficha esta vazia ou o preco de venda e zero.
export const FichaTecnicaSaida = z.strictObject({
  item_id: UuidSchema,
  linhas: z.array(FichaLinhaSaida),
  preco_centavos: z.number().int(),
  custo_total_centavos: z.number().int(),
  insumos_sem_custo: z.number().int(),
  margem_centavos: z.number().int().nullable(),
  margem_percentual: z.number().nullable(),
  // Opcoes de tamanho do item (vazio se o item nao tem grupo de tamanho).
  tamanhos: z.array(FichaTamanhoSaida),
})
export type FichaTecnicaSaida = z.infer<typeof FichaTecnicaSaida>
