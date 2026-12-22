// Acesso a dados do modulo: SO via @whaviso/shared/db, sempre com sql`...` (parametrizado).
// Dono de escrita: contas, membros, convites. Leitura: lojas (pertencimento da loja do convite).
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'
import type { PapelMembro } from '@whaviso/shared/contracts'

export interface Vinculo {
  id: string
  conta_id: string
  loja_id: string | null
  papel: PapelMembro
}

export interface ContaLinha {
  id: string
  nome: string
  criado_em: string
}

export interface MembroLinha {
  id: string
  conta_id: string
  user_id: string
  loja_id: string | null
  papel: PapelMembro
  ativo: boolean
  /** Nome do perfil do login, gravado no aceite do convite. null se o login não tem nome. */
  nome: string | null
  criado_em: string
}

export interface ConviteLinha {
  id: string
  conta_id: string
  loja_id: string | null
  email: string | null
  papel: PapelMembro
  expira_em: string
  criado_em: string
  aceito_em: string | null
  revogado_em: string | null
}

type Bruto<T> = { [K in keyof T]: T[K] extends string | null ? string | Date | T[K] : T[K] }

function iso<T>(linha: Bruto<T>, campos: string[]): T {
  const copia: Record<string, unknown> = { ...linha }
  for (const c of campos) {
    const v = copia[c]
    if (v instanceof Date) copia[c] = v.toISOString()
  }
  return copia as T
}

const mapConta = (r: Bruto<ContaLinha>): ContaLinha => iso<ContaLinha>(r, ['criado_em'])
const mapMembro = (r: Bruto<MembroLinha>): MembroLinha => iso<MembroLinha>(r, ['criado_em'])
const mapConvite = (r: Bruto<ConviteLinha>): ConviteLinha =>
  iso<ConviteLinha>(r, ['expira_em', 'criado_em', 'aceito_em', 'revogado_em'])

export async function vinculosAtivos(exec: Executor, userId: string): Promise<Vinculo[]> {
  return consultar<Vinculo>(
    exec,
    sql`select id, conta_id, loja_id, papel from public.membros
         where user_id = ${userId} and ativo order by criado_em`,
  )
}

/**
 * Diz se o e-mail já tem usuário com vínculo ativo em OUTRA conta (via função definer 0069).
 * Serve a criação do convite: o dono vê o erro na hora, não só no aceite (kenji-r12-002).
 */
export async function emailPertenceAOutraConta(exec: Executor, email: string, contaId: string): Promise<boolean> {
  const r = await consultarUm<{ ok: number }>(
    exec,
    sql`select 1 as ok from public.membros m
         where m.ativo and m.conta_id <> ${contaId}
           and m.user_id = public.plataforma_user_id_por_email(${email})`,
  )
  return r !== null
}

// ---------- gate de allowlist de login (migration 0082) ----------

/** E-mail do usuario no Auth, via funcao SECURITY DEFINER (0069). null se nunca teve e-mail. */
export async function emailDoUsuario(exec: Executor, userId: string): Promise<string | null> {
  const r = await consultarUm<{ email: string | null }>(
    exec,
    sql`select email from public.plataforma_auth_info(array[${userId}]::uuid[]) limit 1`,
  )
  return r?.email ?? null
}

/** true se o e-mail esta APROVADO na allowlist (case-insensitive). */
export async function emailAprovado(exec: Executor, email: string): Promise<boolean> {
  const r = await consultarUm(
    exec,
    sql`select 1 as ok from public.acessos_permitidos
         where lower(email) = lower(${email}) and status = 'aprovado'`,
  )
  return r !== null
}

export async function contaDoDono(exec: Executor, userId: string): Promise<ContaLinha | null> {
  const r = await consultarUm<Bruto<ContaLinha>>(
    exec,
    sql`select id, nome, criado_em from public.contas
         where dono_user_id = ${userId} order by criado_em limit 1`,
  )
  return r ? mapConta(r) : null
}

/** Serializa criacoes concorrentes do mesmo usuario (so vale dentro de transacao). */
export async function travarUsuario(exec: Executor, userId: string): Promise<void> {
  await consultar(exec, sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
}

/** Serializa mutacoes de membros da conta (guarda do ultimo dono). */
export async function travarConta(exec: Executor, contaId: string): Promise<void> {
  await consultar(exec, sql`select id from public.contas where id = ${contaId} for update`)
}

export async function inserirConta(exec: Executor, userId: string, nome: string): Promise<ContaLinha> {
  const r = await consultarUm<Bruto<ContaLinha>>(
    exec,
    sql`insert into public.contas (dono_user_id, nome) values (${userId}, ${nome})
         returning id, nome, criado_em`,
  )
  return mapConta(r!)
}

export async function buscarConta(exec: Executor, contaId: string): Promise<ContaLinha | null> {
  const r = await consultarUm<Bruto<ContaLinha>>(
    exec,
    sql`select id, nome, criado_em from public.contas where id = ${contaId}`,
  )
  return r ? mapConta(r) : null
}

/**
 * Conta pre-provisionada pelo operador (modulo `plataforma_usuarios`) para este e-mail: ja
 * aprovada na allowlist, vinculada por `acessos_permitidos.conta_id`, mas ainda sem dono
 * (`dono_user_id` null) porque a pessoa nunca tinha logado quando foi cadastrada.
 */
export async function contaPreProvisionadaPorEmail(exec: Executor, email: string): Promise<ContaLinha | null> {
  const r = await consultarUm<Bruto<ContaLinha>>(
    exec,
    sql`select c.id, c.nome, c.criado_em from public.acessos_permitidos a
          join public.contas c on c.id = a.conta_id
         where lower(a.email) = lower(${email}) and a.status = 'aprovado' and c.dono_user_id is null
         limit 1`,
  )
  return r ? mapConta(r) : null
}

/**
 * Vincula o dono a uma conta pre-provisionada e aplica o nome escolhido agora pelo dono (o nome
 * gravado na criacao pelo operador era so um rotulo provisorio). Null se perdeu a corrida (a conta
 * ja ganhou dono entre a leitura e esta escrita).
 */
export async function vincularDonoContaPreProvisionada(
  exec: Executor,
  contaId: string,
  userId: string,
  nome: string,
): Promise<ContaLinha | null> {
  const r = await consultarUm<Bruto<ContaLinha>>(
    exec,
    sql`update public.contas set dono_user_id = ${userId}, nome = ${nome}
         where id = ${contaId} and dono_user_id is null
         returning id, nome, criado_em`,
  )
  return r ? mapConta(r) : null
}

export async function renomearConta(exec: Executor, contaId: string, nome: string): Promise<ContaLinha> {
  const r = await consultarUm<Bruto<ContaLinha>>(
    exec,
    sql`update public.contas set nome = ${nome} where id = ${contaId} returning id, nome, criado_em`,
  )
  return mapConta(r!)
}

export async function inserirMembro(
  exec: Executor,
  m: { contaId: string; lojaId: string | null; userId: string; papel: PapelMembro; nome?: string | null },
): Promise<MembroLinha> {
  const r = await consultarUm<Bruto<MembroLinha>>(
    exec,
    sql`insert into public.membros (conta_id, loja_id, user_id, papel, nome)
         values (${m.contaId}, ${m.lojaId}, ${m.userId}, ${m.papel}, ${m.nome ?? null})
         returning id, conta_id, user_id, loja_id, papel, ativo, nome, criado_em`,
  )
  return mapMembro(r!)
}

export async function listarMembros(exec: Executor, contaId: string): Promise<MembroLinha[]> {
  const rs = await consultar<Bruto<MembroLinha>>(
    exec,
    sql`select id, conta_id, user_id, loja_id, papel, ativo, nome, criado_em from public.membros
         where conta_id = ${contaId} order by criado_em, id`,
  )
  return rs.map(mapMembro)
}

export async function buscarMembro(
  exec: Executor,
  id: string,
  contaId: string,
): Promise<MembroLinha | null> {
  const r = await consultarUm<Bruto<MembroLinha>>(
    exec,
    sql`select id, conta_id, user_id, loja_id, papel, ativo, nome, criado_em from public.membros
         where id = ${id} and conta_id = ${contaId}`,
  )
  return r ? mapMembro(r) : null
}

export async function contarDonosAtivos(
  exec: Executor,
  contaId: string,
  excetoMembroId: string,
): Promise<number> {
  const r = await consultarUm<{ n: number }>(
    exec,
    sql`select count(*)::int as n from public.membros
         where conta_id = ${contaId} and papel = 'dono' and ativo and id <> ${excetoMembroId}`,
  )
  return r?.n ?? 0
}

export async function atualizarMembro(
  exec: Executor,
  id: string,
  contaId: string,
  papel: PapelMembro,
  ativo: boolean,
  nome?: string | null,
): Promise<MembroLinha> {
  const r = await consultarUm<Bruto<MembroLinha>>(
    exec,
    sql`update public.membros set papel = ${papel}, ativo = ${ativo}, nome = coalesce(nome, ${nome ?? null})
          where id = ${id} and conta_id = ${contaId}
         returning id, conta_id, user_id, loja_id, papel, ativo, nome, criado_em`,
  )
  return mapMembro(r!)
}

/** Vinculo (ativo ou nao) do usuario naquela conta+loja exata (loja NULL = todas). */
export async function membroExato(
  exec: Executor,
  userId: string,
  contaId: string,
  lojaId: string | null,
): Promise<MembroLinha | null> {
  const r = await consultarUm<Bruto<MembroLinha>>(
    exec,
    sql`select id, conta_id, user_id, loja_id, papel, ativo, nome, criado_em from public.membros
         where user_id = ${userId} and conta_id = ${contaId}
           and loja_id is not distinct from ${lojaId}::uuid`,
  )
  return r ? mapMembro(r) : null
}

// ---------- lojas (somente leitura) ----------

export async function lojaDaConta(exec: Executor, lojaId: string, contaId: string): Promise<boolean> {
  const r = await consultarUm(
    exec,
    sql`select 1 as ok from public.lojas where id = ${lojaId} and conta_id = ${contaId}`,
  )
  return r !== null
}

/** Ids das lojas da conta: o aviso de acesso de um vínculo "todas as lojas" sai em cada uma. */
export async function lojasDaConta(exec: Executor, contaId: string): Promise<string[]> {
  const r = await consultar<{ id: string }>(exec, sql`select id from public.lojas where conta_id = ${contaId}`)
  return r.map((l) => l.id)
}

// ---------- convites ----------

export async function inserirConvite(
  exec: Executor,
  c: {
    contaId: string
    lojaId: string | null
    email: string | null
    papel: PapelMembro
    tokenHash: string
    criadoPor: string
    dias: number
  },
): Promise<ConviteLinha> {
  const r = await consultarUm<Bruto<ConviteLinha>>(
    exec,
    sql`insert into public.convites
          (conta_id, loja_id, email, papel, token_hash, criado_por_membro_id, expira_em)
        values (${c.contaId}, ${c.lojaId}, ${c.email}, ${c.papel}, ${c.tokenHash}, ${c.criadoPor},
                now() + make_interval(days => ${c.dias}::int))
        returning id, conta_id, loja_id, email, papel, expira_em, criado_em, aceito_em, revogado_em`,
  )
  return mapConvite(r!)
}

export async function listarConvitesPendentes(exec: Executor, contaId: string): Promise<ConviteLinha[]> {
  const rs = await consultar<Bruto<ConviteLinha>>(
    exec,
    sql`select id, conta_id, loja_id, email, papel, expira_em, criado_em, aceito_em, revogado_em
          from public.convites
         where conta_id = ${contaId} and aceito_em is null and revogado_em is null
           and expira_em > now()
         order by criado_em, id`,
  )
  return rs.map(mapConvite)
}

export async function buscarConvite(
  exec: Executor,
  id: string,
  contaId: string,
): Promise<ConviteLinha | null> {
  const r = await consultarUm<Bruto<ConviteLinha>>(
    exec,
    sql`select id, conta_id, loja_id, email, papel, expira_em, criado_em, aceito_em, revogado_em
          from public.convites where id = ${id} and conta_id = ${contaId}`,
  )
  return r ? mapConvite(r) : null
}

export async function buscarConvitePorHash(
  exec: Executor,
  tokenHash: string,
): Promise<(ConviteLinha & { expirado: boolean; aceito_por_user_id: string | null }) | null> {
  const r = await consultarUm<Bruto<ConviteLinha> & { expirado: boolean; aceito_por_user_id: string | null }>(
    exec,
    sql`select id, conta_id, loja_id, email, papel, expira_em, criado_em, aceito_em, revogado_em,
               aceito_por_user_id, (expira_em <= now()) as expirado
          from public.convites where token_hash = ${tokenHash}`,
  )
  return r ? { ...mapConvite(r), expirado: r.expirado, aceito_por_user_id: r.aceito_por_user_id } : null
}

/** Convites pendentes e validos do mesmo e-mail na conta, exceto um (aceitos juntos com ele). */
export async function convitesIrmaos(
  exec: Executor,
  contaId: string,
  email: string,
  excetoId: string,
): Promise<ConviteLinha[]> {
  const rs = await consultar<Bruto<ConviteLinha>>(
    exec,
    sql`select id, conta_id, loja_id, email, papel, expira_em, criado_em, aceito_em, revogado_em
          from public.convites
         where conta_id = ${contaId} and lower(email) = lower(${email}) and id <> ${excetoId}
           and aceito_em is null and revogado_em is null and expira_em > now()
         order by criado_em, id`,
  )
  return rs.map(mapConvite)
}

/** Substitui o convite pendente anterior do mesmo e-mail e da mesma loja (reenvio). */
export async function revogarPendentesDoAlvo(
  exec: Executor,
  contaId: string,
  email: string,
  lojaId: string | null,
): Promise<void> {
  await consultar(
    exec,
    sql`update public.convites set revogado_em = now()
         where conta_id = ${contaId} and lower(email) = lower(${email})
           and loja_id is not distinct from ${lojaId}::uuid
           and aceito_em is null and revogado_em is null`,
  )
}

/** Quantos convites pendentes (validos) o e-mail ainda tem na conta. */
export async function contarPendentesDoEmail(exec: Executor, contaId: string, email: string): Promise<number> {
  const r = await consultarUm<{ n: number }>(
    exec,
    sql`select count(*)::int as n from public.convites
         where conta_id = ${contaId} and lower(email) = lower(${email})
           and aceito_em is null and revogado_em is null and expira_em > now()`,
  )
  return r?.n ?? 0
}

// ---------- allowlist de login para convidados (migration 0082) ----------

/** Marca de linha criada por convite: permite desfazer so o que o convite fez. */
const marcaConvite = (contaId: string): string => `convite:${contaId}`
/**
 * Marca da retirada feita pelo convite (cancelar convite, desativar membro). Fica em `observacao`
 * com status 'revogado'. So esta marca pode ser reaberta por um convite novo: a revogacao do
 * operador da Whaviso nunca leva esta marca e nunca reabre.
 */
const marcaConviteRetirado = (contaId: string): string => `convite_retirado:${contaId}`

/**
 * Libera o e-mail convidado na allowlist (senao o login o barra antes do aceite). Cria a linha
 * aprovada, ou aprova uma pendente; nao reabre acesso REVOGADO pelo operador (devolve false).
 * Sem boas-vindas: o convite e o aviso.
 */
export async function liberarEmailConvidado(exec: Executor, email: string, contaId: string): Promise<boolean> {
  const atual = await consultarUm<{ status: string; observacao: string | null }>(
    exec,
    sql`select status, observacao from public.acessos_permitidos where lower(email) = lower(${email})`,
  )
  if (atual?.status === 'revogado') {
    // So reabre a retirada feita por convite. Revogado pelo operador continua recusado.
    if (!atual.observacao?.startsWith('convite_retirado:')) return false
    await consultar(
      exec,
      sql`update public.acessos_permitidos
             set status = 'aprovado', aprovado_em = now(), observacao = ${marcaConvite(contaId)},
                 boas_vindas_enviado_em = coalesce(boas_vindas_enviado_em, now())
           where lower(email) = lower(${email}) and status = 'revogado'
             and observacao = ${atual.observacao}`,
    )
    return true
  }
  if (!atual) {
    await consultar(
      exec,
      sql`insert into public.acessos_permitidos
            (email, status, origem, observacao, aprovado_em, boas_vindas_enviado_em)
          values (${email}, 'aprovado', 'admin', ${marcaConvite(contaId)}, now(), now())
          on conflict (lower(email)) do nothing`,
    )
  } else if (atual.status === 'pendente') {
    await consultar(
      exec,
      sql`update public.acessos_permitidos
             set status = 'aprovado', aprovado_em = now(), boas_vindas_enviado_em = coalesce(boas_vindas_enviado_em, now())
           where lower(email) = lower(${email}) and status = 'pendente'`,
    )
  }
  return true
}

/** Desfaz a liberacao feita por convite desta conta (so a linha marcada por ela). */
export async function retirarLiberacaoDeConvite(exec: Executor, email: string, contaId: string): Promise<void> {
  await consultar(
    exec,
    sql`update public.acessos_permitidos set status = 'revogado', aprovado_em = null, observacao = ${marcaConviteRetirado(contaId)}
         where lower(email) = lower(${email}) and status = 'aprovado'
           and observacao = ${marcaConvite(contaId)}`,
  )
}

/** E-mails dos usuarios (Auth) por id. */
export async function emailsDosUsuarios(exec: Executor, ids: string[]): Promise<Map<string, string | null>> {
  if (ids.length === 0) return new Map()
  const rs = await consultar<{ user_id: string; email: string | null }>(
    exec,
    sql`select user_id, email from public.plataforma_auth_info(${ids}::uuid[])`,
  )
  return new Map(rs.map((r) => [r.user_id, r.email]))
}

/** Nome do perfil (Google ou metadados do Auth) via função SECURITY DEFINER (0179). null se não há nome. */
export async function nomeDoUsuario(exec: Executor, userId: string): Promise<string | null> {
  const r = await consultarUm<{ nome: string | null }>(
    exec,
    sql`select nome from public.plataforma_auth_nome(array[${userId}]::uuid[]) limit 1`,
  )
  return r?.nome ?? null
}

/** Revoga um convite pendente. false se ja estava aceito/revogado. */
export async function revogarConvite(exec: Executor, id: string): Promise<boolean> {
  const rs = await consultar(
    exec,
    sql`update public.convites set revogado_em = now()
         where id = ${id} and aceito_em is null and revogado_em is null returning id`,
  )
  return rs.length === 1
}

/** Consome o convite (uso unico, atomico). false se perdeu a corrida ou nao esta mais valido. */
export async function consumirConvite(exec: Executor, id: string, userId: string): Promise<boolean> {
  const rs = await consultar(
    exec,
    sql`update public.convites set aceito_em = now(), aceito_por_user_id = ${userId}
         where id = ${id} and aceito_em is null and revogado_em is null and expira_em > now()
         returning id`,
  )
  return rs.length === 1
}

// ---------- auditoria (sem PII) ----------

export async function auditar(
  exec: Executor,
  e: {
    tipo: string
    entidade: 'conta' | 'membro' | 'convite'
    entidadeId: string
    lojaId?: string | null
    detalhes?: Record<string, string | boolean | null>
  },
): Promise<void> {
  await consultar(
    exec,
    sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
        values (${e.lojaId ?? null}, ${e.tipo}, ${e.entidade}, ${e.entidadeId}, 'loja',
                ${JSON.stringify(e.detalhes ?? {})}::jsonb)`,
  )
}
