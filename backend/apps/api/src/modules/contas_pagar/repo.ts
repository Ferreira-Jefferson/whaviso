// Leitura do modulo contas a pagar: SO via @whaviso/shared/db, sempre com sql`...` (parametrizado).
// Tudo filtra por loja_id (multi-tenant). Nunca seleciona telefone em claro (so o cifrado). O nome
// do credor vem por read-model (LEFT JOIN em fornecedores/pessoas), sem importar aqueles modulos.
import { consultar, consultarUm, sql, sqlBruto, type Consulta, type Executor } from '@whaviso/shared/db'

const TS = (col: string): Consulta =>
  sqlBruto(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`)
const DIA = (col: string): Consulta => sqlBruto(`to_char(${col}, 'YYYY-MM-DD')`)

export interface FornecedorLinha {
  id: string
  nome: string
  documento: string | null
  telefone_cifrado: Buffer | null
  observacoes: string | null
  ativo: boolean
  criado_em: string
  atualizado_em: string
}

const COLS_FORNECEDOR = sql`id, nome, documento, telefone_cifrado, observacoes, ativo,
  ${TS('criado_em')} as criado_em, ${TS('atualizado_em')} as atualizado_em`

export async function listarFornecedores(exec: Executor, lojaId: string, incluirInativos: boolean) {
  const filtroAtivo = incluirInativos ? sqlBruto('') : sql` and ativo`
  return consultar<FornecedorLinha>(
    exec,
    sql`select ${COLS_FORNECEDOR} from public.fornecedores
         where loja_id = ${lojaId}${filtroAtivo}
         order by ativo desc, nome`,
  )
}

export async function obterFornecedor(exec: Executor, lojaId: string, id: string) {
  return consultarUm<FornecedorLinha>(
    exec,
    sql`select ${COLS_FORNECEDOR} from public.fornecedores where id = ${id} and loja_id = ${lojaId}`,
  )
}

/** Credor fornecedor valido para lancamento: existe, e da loja (traz `ativo` para a regra). */
export async function fornecedorDaLoja(exec: Executor, lojaId: string, id: string) {
  return consultarUm<{ id: string; ativo: boolean }>(
    exec,
    sql`select id, ativo from public.fornecedores where id = ${id} and loja_id = ${lojaId}`,
  )
}

/** Credor pessoa valido para lancamento: existe e e da loja (read-model; nao importa pessoas). */
export async function pessoaDaLoja(exec: Executor, lojaId: string, id: string) {
  return consultarUm<{ id: string; ativo: boolean }>(
    exec,
    sql`select id, ativo from public.pessoas where id = ${id} and loja_id = ${lojaId}`,
  )
}

export interface ContaPagarLinha {
  id: string
  /** Nulo na conta sem credor cadastrado; o texto livre vem em `credor_nome`. */
  credor_tipo: 'fornecedor' | 'pessoa' | null
  credor_id: string | null
  credor_nome: string
  descricao: string
  valor_centavos: number
  vencimento: string | null
  competencia: string | null
  status: 'a_pagar' | 'pago'
  vencida: boolean
  pago_em: string | null
  criado_em: string
  repete_mensal: boolean
  repete: 'mensal' | 'quinzenal' | null
  proxima_vencimento: string | null
  proxima_aparece_em: string | null
}

// credor_id/credor_nome vem da FK coerente (a constraint garante exatamente uma preenchida).
// Próxima conta de uma fixa que ainda não nasceu: mesmo dia no mês seguinte (mês curto usa o último dia).
// Só existe se nenhuma conta da mesma repetição vence depois desta. Entra na lista 30 dias antes.
const PROX_VENC = `case when rec.periodo = 'quinzenal' then c.vencimento + 15
  else least((date_trunc('month', c.vencimento) + interval '1 month')::date + (rec.dia_do_mes - 1),
  (date_trunc('month', c.vencimento) + interval '2 months - 1 day')::date) end`
const PROX_ANTES = `case when rec.periodo = 'quinzenal' then 15 else 30 end`
const PROX_COND = `rec.ativo and c.vencimento is not null and not exists (
  select 1 from public.contas_pagar n where n.recorrencia_id = c.recorrencia_id and n.vencimento > c.vencimento)`
const COLS_CONTA = sql`c.id, c.credor_tipo,
  coalesce(c.fornecedor_id, c.pessoa_id) as credor_id,
  coalesce(f.nome, p.nome, c.para_quem, 'Sem credor') as credor_nome,
  c.descricao, c.valor_centavos,
  ${DIA('c.vencimento')} as vencimento, ${DIA('c.competencia')} as competencia,
  c.status,
  (c.status = 'a_pagar' and c.vencimento < (now() at time zone 'America/Sao_Paulo')::date) as vencida,
  ${TS('c.pago_em')} as pago_em, ${TS('c.criado_em')} as criado_em,
  coalesce(rec.ativo and rec.periodo = 'mensal', false) as repete_mensal,
  ${sqlBruto(`case when rec.ativo then rec.periodo end`)} as repete,
  ${sqlBruto(`case when ${PROX_COND} then to_char(${PROX_VENC}, 'YYYY-MM-DD') end`)} as proxima_vencimento,
  ${sqlBruto(`case when ${PROX_COND} then to_char(${PROX_VENC} - (${PROX_ANTES}), 'YYYY-MM-DD') end`)} as proxima_aparece_em`

const JOIN_CREDOR = sql`from public.contas_pagar c
  left join public.fornecedores f on f.id = c.fornecedor_id
  left join public.pessoas p on p.id = c.pessoa_id
  left join public.contas_pagar_recorrentes rec on rec.id = c.recorrencia_id`

export interface ContasFiltro {
  credorTipo?: 'fornecedor' | 'pessoa'
  status?: 'a_pagar' | 'pago'
  de?: string
  ate?: string
}

export async function listarContas(exec: Executor, lojaId: string, f: ContasFiltro) {
  const partes: Consulta[] = [sql`c.loja_id = ${lojaId}`]
  if (f.credorTipo !== undefined) partes.push(sql`c.credor_tipo = ${f.credorTipo}::credor_tipo`)
  if (f.status !== undefined) partes.push(sql`c.status = ${f.status}::status_conta_pagar`)
  if (f.de !== undefined) partes.push(sql`c.vencimento >= ${f.de}::date`)
  if (f.ate !== undefined) partes.push(sql`c.vencimento <= ${f.ate}::date`)
  const where = partes.reduce((acc, parte, i) => (i === 0 ? parte : sql`${acc} and ${parte}`))
  return consultar<ContaPagarLinha>(
    exec,
    sql`select ${COLS_CONTA} ${JOIN_CREDOR}
         where ${where}
         order by (c.status = 'pago'),
                  case when c.status = 'a_pagar' then c.vencimento end asc nulls last,
                  c.vencimento desc nulls last, c.criado_em desc
         limit 200`,
  )
}

export async function obterConta(exec: Executor, lojaId: string, id: string) {
  return consultarUm<ContaPagarLinha>(
    exec,
    sql`select ${COLS_CONTA} ${JOIN_CREDOR}
         where c.id = ${id} and c.loja_id = ${lojaId}`,
  )
}

// --- Acerto do motoboy por periodo (read-model sobre motoboys + motoboy_lancamentos + acertos) ---

/** Motoboy da loja (read-model; nao importa o modulo motoboys). So valida existencia/escopo. */
export async function motoboyDaLoja(exec: Executor, lojaId: string, id: string) {
  return consultarUm<{ id: string }>(
    exec,
    sql`select id from public.motoboys where loja_id = ${lojaId} and id = ${id}`,
  )
}

/** Agregado cru de UM motoboy no periodo (regime + contagens do ledger). Totais derivados no service. */
export interface AcertoAgregadoDb {
  motoboy_id: string
  motoboy_nome: string
  /** Identidade da conta (mesma pessoa em varias lojas) e a loja desta linha. */
  motoboy_conta_id: string
  loja_id: string
  loja_nome: string
  regime_pagamento: 'por_entrega' | 'fixo' | 'fixo_mais_entrega'
  periodicidade_fixo: 'dia' | 'mes'
  valor_fixo_centavos: number
  qtd_entregas: number
  dias_trabalhados: number
  entregas_centavos: number
  ajustes_centavos: number
  /**
   * SALDO: tudo que ainda nao esta em acerto pago (lancamentos sem acerto_id), em qualquer data. E o que
   * o botao Pagar paga. Entregas, ajustes, dias com entrega e meses (fixo por mes) em aberto.
   */
  entregas_abertas_centavos: number
  ajustes_abertos_centavos: number
  dias_abertos: number
  meses_abertos: number
  /** Entregas que ainda valem e nao estao em acerto pago (quantidade). */
  qtd_abertas: number
  /** Parte do periodo que ja esta em acerto pago (lancamentos com acerto_id dentro de [de,ate]). */
  entregas_pagas_periodo_centavos: number
  ajustes_pagos_periodo_centavos: number
  dias_pagos_periodo: number
  meses_pagos_periodo: number
  /** Ha lancamento do periodo ainda sem acerto / ja em acerto pago. */
  aberto_no_periodo: boolean
  pago_no_periodo: boolean
  /** Ultimo dia de um acerto PAGO que sobrepoe o periodo (null se nenhum). */
  pago_ate: string | null
  pago: boolean
}

// Estorno de entrega (ajuste ligado a um pedido) de motoboy em regime FIXO puro: o fixo nao paga por
// entrega, entao o estorno nao desconta nada. Registros antigos (de antes de a regra existir) seguem no
// ledger append-only, mas ficam fora da soma e das listas.
const ESTORNO_FIXO = (lanc: string): Consulta =>
  sqlBruto(`(${lanc}.tipo = 'ajuste' and ${lanc}.pedido_id is not null and
    (select mb.regime_pagamento::text from public.motoboys mb where mb.id = ${lanc}.motoboy_id) = 'fixo')`)

// Totais sempre DERIVADOS do ledger (float8 evita overflow de int4 na soma). A parcela fixa e o total
// sao calculados no service (regime). O periodo [de,ate] so filtra o que a consulta mostra; o saldo
// (`*_abertas`) e tudo que ainda nao tem acerto_id, em qualquer data. `total_lanc` conta qualquer
// lancamento no periodo (entrega + ajuste) para o criterio de inclusao.
const acertoAgregadoBase = (de: string, ate: string): Consulta => sql`
  select m.id as motoboy_id, coalesce(p.nome, m.nome) as motoboy_nome,
         m.motoboy_conta_id, m.loja_id, lj.nome as loja_nome,
         m.regime_pagamento, m.periodicidade_fixo, m.valor_fixo_centavos,
         coalesce(a.qtd, 0)::int as qtd_entregas,
         coalesce(a.dias, 0)::int as dias_trabalhados,
         coalesce(a.entregas, 0)::float8 as entregas_centavos,
         coalesce(a.ajustes, 0)::float8 as ajustes_centavos,
         coalesce(a.entregas_ab, 0)::float8 as entregas_abertas_centavos,
         coalesce(a.ajustes_ab, 0)::float8 as ajustes_abertos_centavos,
         coalesce(a.dias_ab, 0)::int as dias_abertos,
         coalesce(a.meses_ab, 0)::int as meses_abertos,
         coalesce(a.qtd_ab, 0)::int as qtd_abertas,
         coalesce(a.entregas_pg, 0)::float8 as entregas_pagas_periodo_centavos,
         coalesce(a.ajustes_pg, 0)::float8 as ajustes_pagos_periodo_centavos,
         coalesce(a.dias_pg, 0)::int as dias_pagos_periodo,
         coalesce(a.meses_pg, 0)::int as meses_pagos_periodo,
         coalesce(a.aberto_per, false) as aberto_no_periodo,
         coalesce(a.pago_per, false) as pago_no_periodo,
         (select to_char(max(ac.periodo_fim), 'YYYY-MM-DD') from public.acertos_motoboy ac
           where ac.loja_id = m.loja_id and ac.motoboy_id = m.id and ac.status = 'pago') as pago_ate,
         coalesce(a.total_lanc, 0)::int as total_lanc,
         coalesce(a.saldo_lanc, 0)::int as saldo_lanc
    from public.motoboys m
    join public.lojas lj on lj.id = m.loja_id
    left join public.pessoas p on p.id = m.pessoa_id and p.loja_id = m.loja_id
    left join lateral (
      select -- Periodo (so consulta).
             count(*) filter (where l.noper and l.tipo = 'entrega' and l.viva) as qtd,
             count(distinct l.data) filter (where l.noper and l.tipo = 'entrega' and l.viva) as dias,
             sum(l.valor_centavos) filter (where l.noper and l.tipo = 'entrega') as entregas,
             sum(l.valor_centavos) filter (where l.noper and l.tipo = 'ajuste' and not l.estorno_fixo) as ajustes,
             sum(l.valor_centavos) filter (where l.noper and l.tipo = 'entrega' and l.acerto_id is not null) as entregas_pg,
             sum(l.valor_centavos) filter (where l.noper and l.tipo = 'ajuste' and not l.estorno_fixo and l.acerto_id is not null) as ajustes_pg,
             count(distinct l.data) filter (where l.noper and l.tipo = 'entrega' and l.viva and l.acerto_id is not null) as dias_pg,
             count(distinct l.mes) filter (where l.noper and l.tipo = 'entrega' and l.viva and l.acerto_id is not null) as meses_pg,
             coalesce(bool_or(l.noper and l.acerto_id is null and not l.estorno_fixo), false) as aberto_per,
             coalesce(bool_or(l.noper and l.acerto_id is not null and not l.estorno_fixo), false) as pago_per,
             count(*) filter (where l.noper) as total_lanc,
             -- Saldo (o que Pagar paga): tudo sem acerto, em qualquer data.
             sum(l.valor_centavos) filter (where l.tipo = 'entrega' and l.acerto_id is null) as entregas_ab,
             sum(l.valor_centavos) filter (where l.tipo = 'ajuste' and l.acerto_id is null and not l.estorno_fixo) as ajustes_ab,
             count(*) filter (where l.tipo = 'entrega' and l.viva and l.acerto_id is null) as qtd_ab,
             count(distinct l.data) filter (where l.tipo = 'entrega' and l.viva and l.acerto_id is null) as dias_ab,
             -- Mes novo = mes com entrega aberta e nenhuma entrega paga (o fixo do mes nao se paga 2 vezes).
             count(distinct l.mes) filter (where l.tipo = 'entrega' and l.viva and l.acerto_id is null and not l.mes_pago) as meses_ab,
             count(*) filter (where l.acerto_id is null and not l.estorno_fixo) as saldo_lanc
        from (
          select x.*, to_char(x.data, 'YYYY-MM') as mes,
                 (x.data between ${de}::date and ${ate}::date) as noper,
                 (x.tipo = 'entrega' and exists (
                   select 1 from public.pedidos pe
                    where pe.id = x.pedido_id and pe.entregue_em is not null
                      and pe.status in ('entregue', 'problema', 'cancelado'))) as viva,
                 exists (
                   select 1 from public.motoboy_lancamentos y
                    where y.loja_id = x.loja_id and y.motoboy_id = x.motoboy_id and y.tipo = 'entrega'
                      and y.acerto_id is not null and to_char(y.data, 'YYYY-MM') = to_char(x.data, 'YYYY-MM')) as mes_pago,
                 ${ESTORNO_FIXO('x')} as estorno_fixo
            from public.motoboy_lancamentos x
           where x.motoboy_id = m.id and x.loja_id = m.loja_id
        ) l
    ) a on true`

/** Agregados de todos os motoboys relevantes da loja no periodo. */
export function acertosDoPeriodo(exec: Executor, lojaId: string, de: string, ate: string) {
  return consultar<AcertoAgregadoDb>(
    exec,
    sql`${acertoAgregadoBase(de, ate)}
         where m.loja_id = ${lojaId}
           and (a.total_lanc > 0 or a.saldo_lanc > 0 or (m.ativo and m.regime_pagamento <> 'por_entrega'))
         order by motoboy_nome, m.id`,
  )
}

/** Agregados de todas as lojas pedidas (acerto da conta: leitura somada, so lojas do escopo). */
export function acertosDasLojas(exec: Executor, lojaIds: string[], de: string, ate: string) {
  return consultar<AcertoAgregadoDb>(
    exec,
    sql`${acertoAgregadoBase(de, ate)}
         where m.loja_id = any(${lojaIds}::uuid[])
           and (a.total_lanc > 0 or a.saldo_lanc > 0 or (m.ativo and m.regime_pagamento <> 'por_entrega'))
         order by motoboy_nome, m.motoboy_conta_id, lj.nome, m.id`,
  )
}

/** Agregado de UM motoboy no periodo (usado ao pagar, para recomputar o total dentro da transacao). */
export function acertoDoMotoboy(exec: Executor, lojaId: string, motoboyId: string, de: string, ate: string) {
  return consultarUm<AcertoAgregadoDb>(
    exec,
    sql`${acertoAgregadoBase(de, ate)}
         where m.loja_id = ${lojaId} and m.id = ${motoboyId}`,
  )
}

export interface AcertoLancamentoDb {
  id: string
  motoboy_id: string
  data: string
  tipo: 'entrega' | 'ajuste'
  pedido_id: string | null
  valor_centavos: number
  descricao: string | null
  criado_em: string
}

export interface AcertoLancamentoLojaDb extends AcertoLancamentoDb {
  loja_id: string
  loja_nome: string
}

/** Lancamentos de todas as lojas pedidas no periodo, com a loja de cada um. */
export function lancamentosDasLojas(exec: Executor, lojaIds: string[], de: string, ate: string) {
  return consultar<AcertoLancamentoLojaDb>(
    exec,
    sql`select l.id::text as id, l.motoboy_id, ${DIA('l.data')} as data, l.tipo, l.pedido_id,
               l.valor_centavos, l.descricao, ${TS('l.criado_em')} as criado_em,
               l.loja_id, lj.nome as loja_nome
          from public.motoboy_lancamentos l
          join public.lojas lj on lj.id = l.loja_id
         where l.loja_id = any(${lojaIds}::uuid[]) and l.data between ${de}::date and ${ate}::date
           and not ${ESTORNO_FIXO('l')}
         order by l.data, l.id`,
  )
}

/**
 * O que as lojas ainda devem em lancamentos DEPOIS do periodo (data > ate) e fora de acerto pago.
 * O saldo nao depende do periodo: sem este aviso, a consulta de um periodo antigo mostra R$ 0,00
 * enquanto o motoboy ainda recebe pelas entregas de hoje.
 */
export async function pendenteDepoisDoPeriodo(exec: Executor, lojaIds: string[], ate: string) {
  const r = await consultarUm<{ centavos: number; a_partir_de: string | null }>(
    exec,
    sql`select coalesce(sum(l.valor_centavos), 0)::float8 as centavos,
               to_char(min(l.data), 'YYYY-MM-DD') as a_partir_de
          from public.motoboy_lancamentos l
         where l.loja_id = any(${lojaIds}::uuid[]) and l.data > ${ate}::date
           and not ${ESTORNO_FIXO('l')}
           and (l.tipo <> 'entrega' or exists (
                 select 1 from public.pedidos pe
                  where pe.id = l.pedido_id and pe.entregue_em is not null and pe.status in ('entregue', 'problema', 'cancelado')))
           and l.acerto_id is null`,
  )
  return { centavos: r?.centavos ?? 0, aPartirDe: r?.a_partir_de ?? null }
}

/** Lancamentos (entrega + ajuste) de todos os motoboys da loja no periodo, para anexar por motoboy. */
export function lancamentosDoPeriodo(exec: Executor, lojaId: string, de: string, ate: string) {
  return consultar<AcertoLancamentoDb>(
    exec,
    sql`select l.id::text as id, l.motoboy_id, ${DIA('l.data')} as data, l.tipo, l.pedido_id,
               l.valor_centavos, l.descricao, ${TS('l.criado_em')} as criado_em
          from public.motoboy_lancamentos l
         where l.loja_id = ${lojaId} and l.data between ${de}::date and ${ate}::date
           and not ${ESTORNO_FIXO('l')}
         order by l.motoboy_id, l.data, l.id`,
  )
}

export interface AcertoCanceladoDb {
  motoboy_id: string
  pedido_id: string
  codigo: string
  total_centavos: number
  motivo: string | null
}

/** Pedidos cancelados que tinham motoboy, no periodo (dia de negocio em SP, pela ultima atualizacao). Fora de todo total. */
export function canceladosDoPeriodo(exec: Executor, lojaId: string, de: string, ate: string) {
  return consultar<AcertoCanceladoDb>(
    exec,
    sql`select p.motoboy_id::text as motoboy_id, p.id::text as pedido_id, p.codigo, p.total_centavos::int as total_centavos,
               p.problema_motivo as motivo
          from public.pedidos p
         where p.loja_id = ${lojaId} and p.status = 'cancelado'
           and p.motoboy_id is not null
           and (p.atualizado_em at time zone 'America/Sao_Paulo')::date between ${de}::date and ${ate}::date
         order by p.atualizado_em, p.id`,
  )
}

/**
 * Pedidos com problema que tinham motoboy, por motoboy, no periodo (dia de negocio em Sao Paulo, pela
 * ultima atualizacao). Nao entram na conta (so entrega concluida paga); o acerto da conta os mostra. Problema depois de
 * entregue (entregue_em preenchido) conta como entrega paga, entao fica fora desta lista.
 */
export function problemasDasLojas(exec: Executor, lojaIds: string[], de: string, ate: string) {
  return consultar<{ motoboy_id: string; qtd: number }>(
    exec,
    sql`select p.motoboy_id, count(*)::int as qtd
          from public.pedidos p
         where p.loja_id = any(${lojaIds}::uuid[]) and p.status = 'problema' and p.motoboy_id is not null
           and p.entregue_em is null
           and (p.atualizado_em at time zone 'America/Sao_Paulo')::date between ${de}::date and ${ate}::date
         group by p.motoboy_id`,
  )
}
