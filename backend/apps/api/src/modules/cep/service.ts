// Consulta de CEP no ViaCEP. A chamada sai da api (nunca do navegador) e passa por fetchSeguro:
// só HTTPS, host na allowlist, sem rede privada. Só o CEP (8 dígitos) viaja; nada é logado.
import { z } from 'zod'
import { fetchSeguro, type ResolverDns } from '@whaviso/shared/clientes'

export const HOST_VIACEP = 'viacep.com.br'

export interface EnderecoDoCep {
  logradouro: string
  bairro: string
  cidade: string
  uf: string
}

export interface OpcoesCep {
  fetchImpl?: typeof fetch
  resolverDns?: ResolverDns
  timeoutMs?: number
}

const RespostaViaCep = z.object({
  erro: z.union([z.boolean(), z.string()]).optional(),
  logradouro: z.string().optional(),
  bairro: z.string().optional(),
  localidade: z.string().optional(),
  uf: z.string().optional(),
})

/** Só dígitos, 8 no total; qualquer outra coisa é CEP inválido. */
export function normalizarCep(bruto: string): string | null {
  const d = bruto.replace(/\D/g, '')
  return d.length === 8 ? d : null
}

/**
 * Devolve o endereço do CEP, `null` se o CEP não existe, e lança se o serviço está fora do ar
 * (a tela deixa os campos livres nos dois casos).
 */
export async function consultarCep(cep: string, op: OpcoesCep = {}): Promise<EnderecoDoCep | null> {
  const resp = await fetchSeguro(`https://${HOST_VIACEP}/ws/${cep}/json/`, {
    hostsPermitidos: [HOST_VIACEP],
    timeoutMs: op.timeoutMs ?? 5_000,
    fetchImpl: op.fetchImpl,
    resolverDns: op.resolverDns,
    init: { headers: { accept: 'application/json' } },
  })
  if (!resp.ok) throw new Error(`viacep_http_${resp.status}`)
  const dados = RespostaViaCep.parse(await resp.json())
  if (dados.erro === true || dados.erro === 'true') return null
  return {
    logradouro: dados.logradouro?.trim() ?? '',
    bairro: dados.bairro?.trim() ?? '',
    cidade: dados.localidade?.trim() ?? '',
    uf: (dados.uf ?? '').trim().toUpperCase().slice(0, 2),
  }
}
