import type { FastifyRequest } from 'fastify'
import { papelPermite } from './papeis'

/**
 * Quem pede pode ver dado sensível em claro (telefone do cliente) na loja ativa?
 * Use depois de `exigirPermissao`, que já deixou a grade fresca. Suporte em acesso assistido nunca vê.
 */
export function podeVerDadosSensiveis(req: FastifyRequest): boolean {
  if (req.assistido) return false
  const escopo = req.escopo
  if (!escopo?.loja_ativa) return false
  const papel = escopo.papel_por_loja[escopo.loja_ativa]
  return papel ? papelPermite(papel, 'dados_sensiveis:revelar') : false
}
