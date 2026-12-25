// Regra única de "trazer cadastro de outra loja": o destino é a loja ativa (a guarda da rota já exigiu
// a permissão de gerir nela) e a origem precisa ser outra loja da MESMA conta em que o usuário pode ver
// aquele cadastro. Falha fechada com 404, sem dizer se a loja existe.
import type { EscopoLoja } from '@whaviso/shared/contracts'
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'
import { naoEncontrado, regraNegocio } from '../http_errors'
import { lojasComPermissao } from './consulta'
import type { Permissao } from './papeis'

/**
 * Valida a origem e trava o destino até o fim da transação: dois cliques seguidos entram em fila, e o
 * segundo já encontra o que o primeiro criou (não duplica).
 */
export async function prepararTrazerDeLoja(
  tx: Executor,
  escopo: EscopoLoja,
  origem: string,
  destino: string,
  verOrigem: Permissao,
): Promise<void> {
  if (origem === destino) throw regraNegocio('origem_igual_destino', 'Escolha outra loja para trazer o cadastro.')
  if (!lojasComPermissao(escopo, verOrigem).includes(origem)) throw naoEncontrado('Loja não encontrada')
  // Defesa em profundidade: o banco confirma que as duas lojas são da conta do escopo.
  const lojas = await consultarUm<{ n: number }>(
    tx,
    sql`select count(*)::int as n from public.lojas
         where id = any(${[origem, destino]}::uuid[]) and conta_id = ${escopo.conta_id}`,
  )
  if (lojas?.n !== 2) throw naoEncontrado('Loja não encontrada')
  await consultar(tx, sql`select pg_advisory_xact_lock(hashtext(${'trazer_loja:' + destino}))`)
}

/** Nome comparável: sem acento, caixa nem espaço repetido ("José  Lima" = "jose lima"). */
export function nomeComparavel(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
}
