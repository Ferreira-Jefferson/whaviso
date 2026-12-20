// Acesso a dados do modulo acessos_login: SO via @whaviso/shared/db, sempre com sql`...`
// (parametrizado; SEC-080). Dono de escrita de `acessos_permitidos` no fluxo do operador
// (listar/adicionar/aprovar/revogar). Sem DELETE (negocio: revogar e mudanca de status).
// Datas: timestamptz -> ISO UTC. O e-mail e dado da allowlist (vai no DTO ao operador), nunca em log.
import { consultar, consultarUm, sql, sqlBruto, type Consulta, type Executor } from '@whaviso/shared/db'
import type { AcessoStatus, AcessoTipo } from './schemas'

const TS = (col: string): Consulta =>
  sqlBruto(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`)

export interface AcessoLinha {
  id: string
  email: string
  status: AcessoStatus
  origem: 'pagamento' | 'admin'
  tentativa: boolean
  conta_id: string | null
  observacao: string | null
  aprovado_em: string | null
  boas_vindas_enviado_em: string | null
  criado_em: string
  atualizado_em: string
}

/** Marca da linha criada quando alguem tenta entrar sem estar na lista (patricia-r10-p3-pendente-operadora). */
export const OBSERVACAO_TENTATIVA = 'Tentou entrar sem acesso'

/** Limite contra enxurrada: tentativas novas gravadas na ultima hora (helena-r11-004). */
export const LIMITE_TENTATIVAS_HORA = 20

// Tentativa = linha criada pelo sistema (sem criado_por) com a observacao de tentativa.
const E_TENTATIVA = sql`(criado_por is null and origem = 'admin' and observacao = ${OBSERVACAO_TENTATIVA}::text)`

const SAIDA = sql`
  id, email, status, origem, ${E_TENTATIVA} as tentativa, conta_id, observacao,
  ${TS('aprovado_em')} as aprovado_em, ${TS('boas_vindas_enviado_em')} as boas_vindas_enviado_em,
  ${TS('criado_em')} as criado_em, ${TS('atualizado_em')} as atualizado_em`

/**
 * Resolve o e-mail do usuario autenticado via a funcao `plataforma_auth_info` (mesma fonte que o
 * gate de bootstrap do modulo `conta`). Null se o usuario nao existir no Auth. O e-mail nunca vai a log.
 */
export async function emailDoUsuario(exec: Executor, userId: string): Promise<string | null> {
  const r = await consultarUm<{ email: string }>(
    exec,
    sql`select email from public.plataforma_auth_info(array[${userId}]::uuid[]) limit 1`,
  )
  return r?.email ?? null
}

/** Status da allowlist para um e-mail (case-insensitive). Null quando o e-mail nao esta cadastrado. */
export async function statusDoEmail(exec: Executor, email: string): Promise<AcessoStatus | null> {
  const r = await consultarUm<{ status: AcessoStatus }>(
    exec,
    sql`select status from public.acessos_permitidos where lower(email) = lower(${email}) limit 1`,
  )
  return r?.status ?? null
}

/** Diz se a linha do e-mail nasceu de uma tentativa de login (e nao de um cadastro do operador). */
export async function ehTentativa(exec: Executor, email: string): Promise<boolean> {
  const r = await consultarUm<{ ok: number }>(
    exec,
    sql`select 1 as ok from public.acessos_permitidos
         where lower(email) = lower(${email}) and status = 'pendente'
           and criado_por is null and observacao = ${OBSERVACAO_TENTATIVA}`,
  )
  return r !== null
}

/**
 * Registra como pendente o e-mail de quem tentou entrar sem estar na lista, para a operadora ver
 * e aprovar. Nao mexe em linha existente (aprovado, pendente ou revogado). Ignora operador e
 * membro de conta, que entram por outro caminho (convite ou equipe).
 */
export async function registrarTentativa(exec: Executor, userId: string, email: string): Promise<void> {
  await consultar(
    exec,
    sql`insert into public.acessos_permitidos (email, observacao, origem)
        select ${email}, ${OBSERVACAO_TENTATIVA}, 'admin'
         where not exists (select 1 from public.operadores o where o.user_id = ${userId})
           and not exists (select 1 from public.membros m where m.user_id = ${userId})
           and (select count(*) from public.acessos_permitidos t
                 where t.criado_por is null and t.origem = 'admin' and t.observacao = ${OBSERVACAO_TENTATIVA}::text
                   and t.criado_em > now() - interval '1 hour') < ${LIMITE_TENTATIVAS_HORA}
        on conflict (lower(email)) do nothing`,
  )
}

export async function listar(exec: Executor, status?: AcessoStatus, tipo?: AcessoTipo): Promise<AcessoLinha[]> {
  const s = status ?? null
  const t = tipo ?? null
  return consultar<AcessoLinha>(
    exec,
    sql`select ${SAIDA} from public.acessos_permitidos
         where (${s}::acesso_status is null or status = ${s}::acesso_status)
           and (${t}::text is null or (${t}::text = 'tentativa') = ${E_TENTATIVA})
         order by criado_em desc, id
         limit 200`,
  )
}

export async function obter(exec: Executor, id: string): Promise<AcessoLinha | null> {
  return consultarUm<AcessoLinha>(
    exec,
    sql`select ${SAIDA} from public.acessos_permitidos where id = ${id}`,
  )
}

/** Insere um e-mail novo (status pendente, origem admin). Viola indice unico (23505) se ja existe. */
export async function inserir(
  exec: Executor,
  d: { email: string; observacao: string | null; criadoPor: string },
): Promise<AcessoLinha | null> {
  return consultarUm<AcessoLinha>(
    exec,
    sql`insert into public.acessos_permitidos (email, observacao, origem, criado_por)
        values (${d.email}, ${d.observacao}, 'admin', ${d.criadoPor})
        returning ${SAIDA}`,
  )
}

/**
 * Aprova um acesso pelo id: status -> aprovado, carimba aprovado_por/aprovado_em. Devolve a linha
 * (com boas_vindas_enviado_em atual, para o service decidir se enfileira o boas-vindas). Idempotente:
 * aprovar quem ja esta aprovado mantem o aprovado_em original.
 */
export async function aprovar(
  exec: Executor,
  id: string,
  operadorUserId: string,
): Promise<AcessoLinha | null> {
  return consultarUm<AcessoLinha>(
    exec,
    sql`update public.acessos_permitidos set
          status = 'aprovado',
          aprovado_por = coalesce(aprovado_por, ${operadorUserId}),
          aprovado_em = coalesce(aprovado_em, now())
        where id = ${id}
        returning ${SAIDA}`,
  )
}

/** Marca o boas-vindas como tratado (enfileirado) para nao reenfileirar em futuras aprovacoes. */
export async function marcarBoasVindas(exec: Executor, id: string): Promise<void> {
  await consultar(
    exec,
    sql`update public.acessos_permitidos set boas_vindas_enviado_em = now()
         where id = ${id} and boas_vindas_enviado_em is null`,
  )
}

/**
 * Revoga um acesso (status -> revogado). Limpa `aprovado_em` por coerencia com a check
 * `acessos_permitidos_aprovado_coerente` (aprovado_em so com status 'aprovado').
 */
export async function revogar(exec: Executor, id: string): Promise<AcessoLinha | null> {
  return consultarUm<AcessoLinha>(
    exec,
    sql`update public.acessos_permitidos set status = 'revogado', aprovado_em = null
         where id = ${id} returning ${SAIDA}`,
  )
}
