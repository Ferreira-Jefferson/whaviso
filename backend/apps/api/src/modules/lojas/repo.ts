// SQL parametrizado do modulo (SEC-080). Dono de escrita de `lojas`.
// Leituras cruzadas (documentadas no MODULE.md): numeros_whatsapp (so contagem), membros
// (so para achar a conta do dono, pois o kernel de escopo exclui lojas inativas e conta sem loja) e
// a disponibilidade (horarios_funcionamento + excecoes_disponibilidade, so leitura) para derivar
// `aberta_agora` pelo kernel, sem importar o modulo disponibilidade.
import { consultar, consultarUm, sql, sqlBruto, type Executor } from '@whaviso/shared/db'
import type { FaixaHorario, Excecao } from '@whaviso/shared/disponibilidade'
import type { Cores, Endereco } from './schemas'

export interface LojaLinha {
  id: string
  conta_id: string
  nome: string
  sigla: string
  logo_url: string | null
  cores: Cores
  endereco: Endereco | null
  ativo: boolean
  atende_salao: boolean
  pausada: boolean
  pausada_motivo: string | null
  pausada_ate: Date | null
  capacidade_por_janela: number | null
  capacidade_janela_minutos: number
  criado_em: Date
  atualizado_em: Date
  numeros_total: number
  numeros_conectados: number
}

const COLUNAS = sql`
  l.id, l.conta_id, l.nome, l.sigla, l.logo_url, l.cores, l.endereco,
  l.ativo, l.atende_salao, l.pausada, l.pausada_motivo, l.pausada_ate,
  l.capacidade_por_janela, l.capacidade_janela_minutos, l.criado_em, l.atualizado_em,
  coalesce(n.total, 0)::int as numeros_total, coalesce(n.conectados, 0)::int as numeros_conectados
  from public.lojas l
  left join lateral (
    select count(*) as total, count(*) filter (where status = 'conectado') as conectados
      from public.numeros_whatsapp w where w.loja_id = l.id and w.status <> 'removido'
  ) n on true`

/** Lojas do escopo (ids vindos do kernel) + inativas da conta quando `contaInativas` informada. */
export function listar(ex: Executor, lojaIds: string[], contaInativas: string | null) {
  return consultar<LojaLinha>(
    ex,
    sql`select ${COLUNAS}
         where l.id = any(${lojaIds}::uuid[])
            or (${contaInativas}::uuid is not null and l.conta_id = ${contaInativas}::uuid and not l.ativo)
         order by l.nome, l.id`,
  )
}

export function buscar(ex: Executor, id: string, contaId: string) {
  return consultarUm<LojaLinha>(
    ex,
    sql`select ${COLUNAS} where l.id = ${id} and l.conta_id = ${contaId}`,
  )
}

// --- Disponibilidade (so leitura) para derivar `aberta_agora` pelo kernel, em LOTE (sem N+1).
// time -> "HH:mm", date -> "YYYY-MM-DD"; a fonte unica da disponibilidade e o modulo disponibilidade,
// aqui so lemos as tabelas compartilhadas (grant SELECT de whaviso_api, migration 0024).
const HM = (col: string) => sqlBruto(`to_char(${col}, 'HH24:MI')`)
const DATA = (col: string) => sqlBruto(`to_char(${col}, 'YYYY-MM-DD')`)

export type FaixaDeLoja = FaixaHorario & { loja_id: string }
export type ExcecaoDeLoja = Excecao & { loja_id: string }

/** Faixas de horario ATIVAS das lojas informadas (uma query filtrando loja_id = any(...)). */
export function faixasAtivas(ex: Executor, lojaIds: string[]) {
  return consultar<FaixaDeLoja>(
    ex,
    sql`select loja_id, dia_semana, ${HM('abre')} as abre, ${HM('fecha')} as fecha
          from public.horarios_funcionamento
         where loja_id = any(${lojaIds}::uuid[]) and ativo`,
  )
}

/** Excecoes ATIVAS das lojas numa data (America/Sao_Paulo); uma query filtrando loja_id = any(...). */
export function excecoesNaData(ex: Executor, lojaIds: string[], data: string) {
  return consultar<ExcecaoDeLoja>(
    ex,
    sql`select loja_id, ${DATA('data')} as data, fechado,
               ${HM('abre')} as abre, ${HM('fecha')} as fecha
          from public.excecoes_disponibilidade
         where loja_id = any(${lojaIds}::uuid[]) and ativo and data = ${data}::date`,
  )
}

/** Contas em que o usuario e dono de TODAS as lojas (membro dono ativo com loja_id nulo). */
export async function contasDoDono(ex: Executor, userId: string): Promise<string[]> {
  const rows = await consultar<{ conta_id: string }>(
    ex,
    sql`select distinct conta_id from public.membros
         where user_id = ${userId} and ativo and papel = 'dono' and loja_id is null`,
  )
  return rows.map((r) => r.conta_id)
}

const json = (v: unknown): string | null => (v === undefined || v === null ? null : JSON.stringify(v))

export interface NovaLoja {
  nome: string
  endereco?: Endereco | undefined
}

export async function inserir(ex: Executor, contaId: string, n: NovaLoja): Promise<string> {
  const r = await consultarUm<{ id: string }>(
    ex,
    sql`insert into public.lojas (conta_id, nome, endereco)
        values (${contaId}, ${n.nome}, ${json(n.endereco)}::jsonb)
        returning id`,
  )
  return r!.id
}

export interface Parcial {
  nome?: string | undefined
  sigla?: string | undefined
  endereco?: Endereco | null | undefined
  cores?: Cores | undefined
  atende_salao?: boolean | undefined
  logo_url?: string | null | undefined
}

/** Atualiza so os campos presentes (undefined = manter; null = limpar). Escopada por conta. */
export async function atualizar(ex: Executor, id: string, contaId: string, p: Parcial) {
  const tem = (k: keyof Parcial) => p[k] !== undefined
  await consultar(
    ex,
    sql`update public.lojas set
          nome = case when ${tem('nome')}::boolean then ${p.nome ?? null} else nome end,
          sigla = case when ${tem('sigla')}::boolean then ${p.sigla ?? null} else sigla end,
          endereco = case when ${tem('endereco')}::boolean then ${json(p.endereco)}::jsonb else endereco end,
          cores = case when ${tem('cores')}::boolean then ${json(p.cores) ?? '{}'}::jsonb else cores end,
          atende_salao = case when ${tem('atende_salao')}::boolean then ${p.atende_salao ?? false} else atende_salao end,
          logo_url = case when ${tem('logo_url')}::boolean then ${p.logo_url ?? null} else logo_url end
        where id = ${id} and conta_id = ${contaId}`,
  )
}

export async function definirAtivo(ex: Executor, id: string, contaId: string, ativo: boolean) {
  await consultar(
    ex,
    sql`update public.lojas set ativo = ${ativo} where id = ${id} and conta_id = ${contaId}`,
  )
}

/** Pausa a loja agora (G7): motivo e prazo opcionais. Escopada por conta. */
export async function pausar(
  ex: Executor,
  id: string,
  contaId: string,
  p: { motivo: string | null; ate: string | null },
) {
  await consultar(
    ex,
    sql`update public.lojas
          set pausada = true, pausada_motivo = ${p.motivo}, pausada_ate = ${p.ate}::timestamptz
        where id = ${id} and conta_id = ${contaId}`,
  )
}

/** Despausa a loja e limpa motivo/prazo. Escopada por conta. */
export async function despausar(ex: Executor, id: string, contaId: string) {
  await consultar(
    ex,
    sql`update public.lojas set pausada = false, pausada_motivo = null, pausada_ate = null
        where id = ${id} and conta_id = ${contaId}`,
  )
}

/** Define a capacidade por janela (NULL = sem limite) e, se informado, o tamanho da janela. */
export async function definirCapacidade(
  ex: Executor,
  id: string,
  contaId: string,
  c: { porJanela: number | null; janelaMinutos: number | undefined },
) {
  const janela =
    c.janelaMinutos === undefined
      ? sql`capacidade_janela_minutos`
      : sql`${c.janelaMinutos}::int`
  await consultar(
    ex,
    sql`update public.lojas
          set capacidade_por_janela = ${c.porJanela},
              capacidade_janela_minutos = ${janela}
        where id = ${id} and conta_id = ${contaId}`,
  )
}

/** Trava as lojas ativas da conta (serializa desativacoes concorrentes) e devolve os ids. */
export async function travarAtivas(ex: Executor, contaId: string): Promise<string[]> {
  const rows = await consultar<{ id: string }>(
    ex,
    sql`select id from public.lojas where conta_id = ${contaId} and ativo order by id for update`,
  )
  return rows.map((r) => r.id)
}

/** Auditoria sem PII: so o tipo e os NOMES dos campos alterados. */
export async function registrarEvento(
  ex: Executor,
  lojaId: string,
  tipo:
    | 'loja.criada'
    | 'loja.atualizada'
    | 'loja.desativada'
    | 'loja.reativada'
    | 'loja.pausada'
    | 'loja.despausada'
    | 'loja.capacidade_definida',
  campos: string[],
) {
  await consultar(
    ex,
    sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
        values (${lojaId}, ${tipo}, 'loja', ${lojaId}, 'loja', ${JSON.stringify({ campos })}::jsonb)`,
  )
}
