// Fiacao de PRODUCAO do RAG. O cliente de embeddings usa o adaptador OpenRouter com a credencial da
// PLATAFORMA (`OPEN_ROUTER` no processo do atendente), nao a chave da loja (RAG.md 4). Trocar o
// provedor de embedding e mudanca pontual aqui, sem tocar no retriever/ingestor.
import { criarLlmLaboratorio, laboratorioLigado } from '@whaviso/shared/clientes'
import type { Logger } from '@whaviso/shared/logger'
import { criarAdaptadorOpenRouter, type AdaptadorProvedor } from '../llm_client'
import {
  criarClienteEmbeddingsPlataforma,
  type ClienteEmbeddings,
  type OpcoesClienteEmbeddings,
} from './embeddings'

export interface OpcoesEmbeddingsProducao {
  logger: Logger
  modelo?: string
  dimensao?: number
  obterChave?: OpcoesClienteEmbeddings['obterChave']
}

/** Cliente de embeddings pronto para producao (OpenRouter + credencial da plataforma `OPEN_ROUTER`). */
export function criarClienteEmbeddingsProducao(
  op: OpcoesEmbeddingsProducao,
  env: Record<string, string | undefined> = process.env,
): ClienteEmbeddings {
  // Laboratório das personas: embedding falso (1536 dimensões) e chave de mentira. Só com a variável do laboratório.
  const lab = laboratorioLigado(env)
  const adaptador: AdaptadorProvedor = lab
    ? { ...criarLlmLaboratorio(), provedor: 'openrouter' }
    : criarAdaptadorOpenRouter({})
  const obterChave = op.obterChave ?? (lab ? () => 'chave-de-laboratorio' : undefined)
  return criarClienteEmbeddingsPlataforma({
    adaptador,
    logger: op.logger,
    ...(obterChave ? { obterChave } : {}),
    ...(op.modelo ? { modelo: op.modelo } : {}),
    ...(op.dimensao ? { dimensao: op.dimensao } : {}),
  })
}
