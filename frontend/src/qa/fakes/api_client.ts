// QA harness (dev-only): substitui a INSTANCIA do apiClient por uma que responde com os mocks
// locais, ignorando o schema Zod, o Bearer e o Supabase. So e usada quando o Vite roda em
// mode 'qa' (alias exato de '@/shared/api_client'); nunca entra no build de producao.
// Reexporta o resto do modulo real para nao mudar o contrato de import de ninguem.
export { criarApiClient, retryTransitorio, corpoSemLojaId } from '@/shared/api_client/client'
export type { ApiClient, DepsApiClient, OpcoesRequisicao } from '@/shared/api_client/client'
export { mensagemDeErro } from '@/shared/api_client/mensagens'
export { ApiError } from '@/shared/api_client/errors'
export { definirLojaAtiva, lerLojaAtiva } from '@/shared/api_client/loja_ativa'

import type { ApiClient, OpcoesRequisicao } from '@/shared/api_client/client'
import type { PedidoStatusEntrada } from '@/shared/contracts/_generated/pedidos'
import { mockFor } from '../mocks'
import { mudarEtapaFalsa } from '../pedidos_falsos'

function responder<T>(path: string): Promise<T> {
  return Promise.resolve(mockFor(path) as T)
}

export const apiClient: ApiClient = {
  get: <T>(path: string) => responder<T>(path),
  post: async <T>(path: string, opcoes?: OpcoesRequisicao) => {
    const etapa = /^\/pedidos\/([^/]+)\/status$/.exec(path)
    if (etapa) return mudarEtapaFalsa(etapa[1]!, opcoes?.body as PedidoStatusEntrada) as T
    return responder<T>(path)
  },
  put: <T>(path: string) => responder<T>(path),
  patch: <T>(path: string) => responder<T>(path),
  delete: <T>(path: string) => responder<T>(path),
}
