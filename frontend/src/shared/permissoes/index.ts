// Permissões do painel: o mapa vem da api (gerado em _generated/mapa.ts). Importe daqui, nunca do _generated.
export {
  ESCOPO_DA_CHAVE,
  PERMISSAO_DO_ENDPOINT,
  PADRAO_DA_LOJA,
  PADRAO_DO_CONSOLE,
  type ChavePermissao,
  type EndpointComPermissao,
} from './_generated/mapa'

import { PERMISSAO_DO_ENDPOINT, type ChavePermissao, type EndpointComPermissao } from './_generated/mapa'

/** Chave que a api exige para o endpoint (ex.: 'POST /fiscal/documentos' => 'fiscal:gerir'). */
export function chaveDoEndpoint(endpoint: EndpointComPermissao): ChavePermissao {
  return PERMISSAO_DO_ENDPOINT[endpoint]
}
export { usePermissoesConsole, usePodeNoConsole, usePodeEndpointConsole } from './console'
