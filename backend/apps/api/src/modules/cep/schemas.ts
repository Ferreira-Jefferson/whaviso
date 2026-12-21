import { z } from 'zod'

export const CepParams = z.object({ cep: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP inválido') }).strict()

export const EnderecoDoCepSaida = z
  .object({
    logradouro: z.string(),
    bairro: z.string(),
    cidade: z.string(),
    uf: z.string(),
  })
  .strict()
