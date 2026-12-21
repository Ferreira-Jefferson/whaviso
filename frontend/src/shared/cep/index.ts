// Consulta de CEP pela api (GET /v1/cep/:cep). O navegador não chama o ViaCEP: a CSP não deixa.
// Compartilhado entre o endereço da loja e o pedido manual.
import { z } from 'zod'
import { apiClient, ApiError } from '@/shared/api_client'

export const EnderecoDoCep = z.object({
  logradouro: z.string(),
  bairro: z.string(),
  cidade: z.string(),
  uf: z.string(),
})
export type EnderecoDoCep = z.infer<typeof EnderecoDoCep>

/** Só dígitos; null quando não são 8. */
export function cepComOitoDigitos(bruto: string): string | null {
  const d = bruto.replace(/\D/g, '')
  return d.length === 8 ? d : null
}

/** Endereço do CEP, ou null quando o CEP não existe. Lança quando o serviço está fora do ar. */
export async function buscarCep(cep: string, signal?: AbortSignal): Promise<EnderecoDoCep | null> {
  try {
    return await apiClient.get<EnderecoDoCep>(`/cep/${cep}`, { schema: EnderecoDoCep, signal })
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}
