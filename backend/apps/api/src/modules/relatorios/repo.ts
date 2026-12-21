// Acesso a dados dos relatorios (read-model): SO SELECT, parametrizado via sql`...`. Toda
// consulta filtra por loja_id e agrega no banco. Le pedidos, itens_pedido, itens, categorias,
// movimentos_caixa, pagamentos por SQL (sem importar o codigo desses modulos). Nenhum dado
// pessoal e selecionado (clientes so por contagem de ids distintos, sem expor id).
import { consultar, consultarUm, sql, sqlBruto, type Consulta, type Executor } from '@whaviso/shared/db'
import { TZ } from '@whaviso/shared/datas'
import type { Dimensao, VendasFiltro } from './schemas'
import { RE_DIMENSAO_OPCAO } from './schemas'

export interface Janela {
  lojaIds: string[]
  /** Datas de negocio de SP (ate inclusivo): entram nas funcoes de faturamento do banco. */
  de: string
  ate: string
  /** Visao "todas as lojas": motoboy agrupa pela identidade da conta (a mesma pessoa em varias lojas). */
  consolidado: boolean
  inicio: Date
  fim: Date
}

export interface GrupoLinha {
  chave: string
  /** Rotulo legivel quando a chave nao e exibivel (ex.: id do motoboy); null => o servico deriva. */
  rotulo: string | null
  pedidos: number
  quantidade: number | null
  faturamento: number
  total_grupo: number
  /** Custo (ficha tecnica) das unidades com custo conhecido; null se nenhuma unidade do grupo tem. */
  custo?: number | null
  /** Receita das unidades com custo conhecido (base honesta do lucro). */
  fat_com_custo?: number
  /** Unidades vendidas sem ficha ou com insumo sem custo: ficam fora de custo e lucro. */
  qtd_sem_custo?: number
}

// --- Montador flexivel (grao de item) ----------------------------------------
// TZ e constante do codigo; toda expressao abaixo e literal de LISTA FECHADA (nunca entrada).
// Os VALORES de entrada (ids, nomes de filtro, grupo_id) entram SEMPRE como parametro via sql``.
const LOCAL = `(p.criado_em at time zone '${TZ}')`
const EXPR_TEMPO: Record<string, string> = {
  dia: `to_char(${LOCAL}::date, 'YYYY-MM-DD')`,
  semana: `to_char(date_trunc('week', ${LOCAL}), 'YYYY-MM-DD')`,
  mes: `to_char(date_trunc('month', ${LOCAL}), 'YYYY-MM')`,
  hora: `lpad(extract(hour from ${LOCAL})::int::text, 2, '0')`,
  dia_semana: `extract(dow from ${LOCAL})::int::text`,
}
const DIMENSOES_TEMPO = new Set(Object.keys(EXPR_TEMPO))
// Dimensoes cuja chave e uma expressao simples sobre a linha (sem rotulo proprio).
const EXPR_FIXA: Record<string, string> = {
  ...EXPR_TEMPO,
  origem: 'p.origem::text',
  modalidade: 'p.modalidade::text',
  categoria: `coalesce(c.nome, 'Sem categoria')`,
  item: 'i.nome_snapshot',
  loja: 'p.loja_id::text',
}

const JOINS_BASE = sqlBruto(`from public.itens_pedido i
    join public.pedidos p on p.id = i.pedido_id and p.loja_id = i.loja_id
    left join public.itens it on it.id = i.item_id and it.loja_id = i.loja_id
    left join public.categorias c on c.id = it.categoria_id and c.loja_id = i.loja_id
    join public.lojas lj on lj.id = p.loja_id
    left join public.motoboys m on m.id = p.motoboy_id and m.loja_id = p.loja_id
    left join public.motoboys_conta mc on mc.id = m.motoboy_conta_id`)

// Custo por linha de item: ficha tecnica ativa do item (soma de quantidade x custo do insumo, por linha
// arredondada ao centavo, igual a ficha em Estoque) vezes o multiplicador das opcoes escolhidas (migration 0114;
// sem multiplicador vale 1). Custo so e "conhecido" com ficha e todos os insumos com custo: nunca lucro falso.
const JOINS_CUSTO = sqlBruto(`left join lateral (
      select count(*)::int as linhas,
             (count(*) filter (where ins.custo_unitario_centavos is null))::int as sem_custo,
             coalesce(sum(round(ft.quantidade * coalesce(ins.custo_unitario_centavos, 0))), 0) as custo
        from public.fichas_tecnicas ft
        join public.insumos ins on ins.id = ft.insumo_id and ins.loja_id = ft.loja_id
       where ft.loja_id = i.loja_id and ft.item_id = i.item_id and ft.ativo) fc on true
    left join lateral (
      select coalesce(exp(sum(ln(fm.multiplicador))), 1) as mult
        from public.itens_pedido_opcoes io
        join public.ficha_multiplicadores fm
          on fm.loja_id = i.loja_id and fm.item_id = i.item_id and fm.opcao_id = io.opcao_id and fm.ativo
       where io.item_pedido_id = i.id) fmx on true`)
const CUSTO_CONHECIDO = 'i.item_id is not null and coalesce(fc.linhas, 0) > 0 and fc.sem_custo = 0'
const CUSTO_LINHA = '(round(fc.custo * fmx.mult) * i.quantidade)'
// Mesmo custo para a linha da comanda do salao: o multiplicador vem do jsonb comanda_itens.opcoes (0112).
const JOINS_CUSTO_COMANDA = sqlBruto(`left join lateral (
      select count(*)::int as linhas,
             (count(*) filter (where ins.custo_unitario_centavos is null))::int as sem_custo,
             coalesce(sum(round(ft.quantidade * coalesce(ins.custo_unitario_centavos, 0))), 0) as custo
        from public.fichas_tecnicas ft
        join public.insumos ins on ins.id = ft.insumo_id and ins.loja_id = ft.loja_id
       where ft.loja_id = ci.loja_id and ft.item_id = ci.item_id and ft.ativo) fc on true
    left join lateral (
      select coalesce(exp(sum(ln(fm.multiplicador))), 1) as mult
        from jsonb_array_elements(ci.opcoes) e
        join public.ficha_multiplicadores fm
          on fm.loja_id = ci.loja_id and fm.item_id = ci.item_id
         and fm.opcao_id::text = e->>'opcao_id' and fm.ativo) fmx on true`)
const CUSTO_CONHECIDO_COMANDA = 'coalesce(fc.linhas, 0) > 0 and fc.sem_custo = 0'
const CUSTO_LINHA_COMANDA = '(round(fc.custo * fmx.mult) * ci.quantidade)'
const COLUNAS_CUSTO = sqlBruto(`sum(case when ${CUSTO_CONHECIDO} then ${CUSTO_LINHA} end)::float8 as custo,
             coalesce(sum(i.total_centavos) filter (where ${CUSTO_CONHECIDO}), 0)::float8 as fat_com_custo,
             coalesce(sum(i.quantidade) filter (where not (${CUSTO_CONHECIDO})), 0)::int as qtd_sem_custo`)

function grupoIdDaDimensao(dim: Dimensao): string | null {
  return RE_DIMENSAO_OPCAO.test(dim) ? dim.slice('opcao:'.length) : null
}

/** Uma condicao de filtro (dimensao + valores). Valores sempre como parametro; nunca concatenados. */
function condicaoFiltro(f: VendasFiltro, consolidado: boolean): Consulta {
  const g = grupoIdDaDimensao(f.dimensao)
  if (g !== null) {
    // Mantem a linha cujo item tem, nesse grupo de opcao, alguma das opcoes escolhidas.
    return sql`exists (
      select 1 from public.itens_pedido_opcoes o
        join public.opcoes op on op.id = o.opcao_id and op.loja_id = o.loja_id
       where o.item_pedido_id = i.id and op.grupo_id = ${g} and o.nome_snapshot = any(${f.valores}))`
  }
  if (f.dimensao === 'motoboy') {
    const sem = f.valores.includes('sem')
    const ids = f.valores.filter((v) => v !== 'sem')
    // Consolidado: o valor e a identidade da conta (cobre as linhas da pessoa em todas as lojas).
    const col = sqlBruto(consolidado ? 'm.motoboy_conta_id::text' : 'p.motoboy_id::text')
    if (ids.length && sem) return sql`(${col} = any(${ids}) or p.motoboy_id is null)`
    if (ids.length) return sql`${col} = any(${ids})`
    return sqlBruto('p.motoboy_id is null')
  }
  return sql`${sqlBruto(EXPR_FIXA[f.dimensao]!)} = any(${f.valores})`
}

/** WHERE comum: loja, entregue, nao cancelado, periodo e os filtros combinados (E entre eles). */
function whereBase(j: Janela, filtros: readonly VendasFiltro[]): Consulta {
  let w = sql`p.loja_id = any(${j.lojaIds}::uuid[]) and p.status = 'entregue' and not i.cancelado
      and p.criado_em >= ${j.inicio} and p.criado_em < ${j.fim}`
  for (const f of filtros) w = sql`${w} and (${condicaoFiltro(f, j.consolidado)})`
  return w
}

/** Linhas do relatorio flexivel, no grao de item. Dimensao fixa ou 'opcao:<grupo_id>'. */
export async function vendasFlexivel(
  exec: Executor, j: Janela, dim: Dimensao, filtros: readonly VendasFiltro[], limite: number,
): Promise<GrupoLinha[]> {
  const g = grupoIdDaDimensao(dim)
  let chave: Consulta
  let rotulo: Consulta
  let joinExtra: Consulta = sqlBruto('')
  if (g !== null) {
    // Agrupa pela opcao escolhida dentro do grupo; item sem opcao no grupo vira "(sem opção)".
    joinExtra = sql`left join lateral (
        select o.nome_snapshot as nome
          from public.itens_pedido_opcoes o
          join public.opcoes op on op.id = o.opcao_id and op.loja_id = o.loja_id
         where o.item_pedido_id = i.id and op.grupo_id = ${g}) optd on true`
    chave = sqlBruto(`coalesce(optd.nome, '(sem opção)')`)
    rotulo = sqlBruto('null')
  } else if (dim === 'motoboy') {
    // Em "todas as lojas" o mesmo motoboy aparece uma vez por loja, com o nome da loja no rótulo
    // (antes somava as lojas numa linha só, sem dizer de onde vinha o valor).
    chave = sqlBruto(j.consolidado
      ? `coalesce(m.motoboy_conta_id::text || ':' || p.loja_id::text, 'sem')`
      : `coalesce(m.id::text, 'sem')`)
    rotulo = sqlBruto(j.consolidado
      ? `coalesce(mc.nome || ' (' || lj.nome || ')', 'Sem motoboy')`
      : `coalesce(m.nome, 'Sem motoboy')`)
  } else if (dim === 'loja') {
    chave = sqlBruto('p.loja_id::text')
    rotulo = sqlBruto('lj.nome')
  } else {
    chave = sqlBruto(EXPR_FIXA[dim]!)
    rotulo = sqlBruto('null')
  }
  const ordem = DIMENSOES_TEMPO.has(dim) ? sqlBruto('chave') : sqlBruto('faturamento desc, chave')
  const consulta = sql`with g as (
      select ${chave} as chave, ${rotulo} as rotulo,
             count(distinct p.id)::int as pedidos,
             sum(i.quantidade)::int as quantidade,
             sum(i.total_centavos)::float8 as faturamento,
             ${COLUNAS_CUSTO}
        ${JOINS_BASE}
        ${JOINS_CUSTO}
        ${joinExtra}
       where ${whereBase(j, filtros)}
       group by 1, 2)
    select chave, rotulo, pedidos, quantidade, faturamento, custo, fat_com_custo, qtd_sem_custo,
           (sum(faturamento) over ())::float8 as total_grupo
      from g order by ${ordem} limit ${limite}`
  return consultar<GrupoLinha>(exec, consulta)
}

export interface TotalVendas {
  pedidos: number
  faturamento: number
  custo?: number | null
  fat_com_custo?: number
  qtd_sem_custo?: number
}

/** Universo honesto do relatorio (mesmos filtros, sem agrupar nem multiplicar por opcao). */
export async function totalVendasFiltrado(
  exec: Executor, j: Janela, filtros: readonly VendasFiltro[],
): Promise<TotalVendas> {
  const r = await consultarUm<TotalVendas>(
    exec,
    sql`select count(distinct p.id)::int as pedidos,
               coalesce(sum(i.total_centavos), 0)::float8 as faturamento,
               ${COLUNAS_CUSTO}
          ${JOINS_BASE}
          ${JOINS_CUSTO}
         where ${whereBase(j, filtros)}`,
  )
  return r!
}

// --- Salao (mesa): fonte propria, nao se liga a pedidos, fica fora do montador ----
/**
 * Vendas do salao por mesa: comandas FECHADAS, periodo pela data de fechamento. Com mais de uma loja
 * na visao, o rotulo leva o nome da loja ("Mesa 1 (Loja X)"): sem isso as mesas homonimas se confundem.
 * Custo: mesma regra do delivery (ficha tecnica ativa x multiplicador das opcoes em comanda_itens.opcoes).
 */
export async function vendasPorMesa(exec: Executor, j: Janela): Promise<GrupoLinha[]> {
  const comLoja = j.consolidado || j.lojaIds.length > 1
  const rotulo = sqlBruto(comLoja ? `me.nome || ' (' || lj.nome || ')'` : 'me.nome')
  return consultar<GrupoLinha>(
    exec,
    sql`with g as (
        select me.id::text as chave, ${rotulo} as rotulo,
               count(*)::int as pedidos,
               null::int as quantidade,
               sum(c.total_centavos)::float8 as faturamento
          from public.comandas c
          join public.mesas me on me.id = c.mesa_id and me.loja_id = c.loja_id
          join public.lojas lj on lj.id = c.loja_id
         where c.loja_id = any(${j.lojaIds}::uuid[]) and c.status = 'fechada'
           and c.fechada_em >= ${j.inicio} and c.fechada_em < ${j.fim}
         group by 1, 2),
      cu as (
        select c.mesa_id::text as chave,
               sum(case when ${sqlBruto(CUSTO_CONHECIDO_COMANDA)} then ${sqlBruto(CUSTO_LINHA_COMANDA)} end)::float8 as custo,
               coalesce(sum(ci.quantidade * ci.preco_unitario_centavos)
                        filter (where ${sqlBruto(CUSTO_CONHECIDO_COMANDA)}), 0)::float8 as fat_com_custo,
               coalesce(sum(ci.quantidade) filter (where not (${sqlBruto(CUSTO_CONHECIDO_COMANDA)})), 0)::int as qtd_sem_custo
          from public.comanda_itens ci
          join public.comandas c on c.id = ci.comanda_id and c.loja_id = ci.loja_id
          ${JOINS_CUSTO_COMANDA}
         where c.loja_id = any(${j.lojaIds}::uuid[]) and c.status = 'fechada'
           and c.fechada_em >= ${j.inicio} and c.fechada_em < ${j.fim}
         group by 1)
      select g.chave, g.rotulo, g.pedidos, g.quantidade, g.faturamento,
             cu.custo, coalesce(cu.fat_com_custo, 0)::float8 as fat_com_custo,
             coalesce(cu.qtd_sem_custo, 0)::int as qtd_sem_custo,
             (sum(g.faturamento) over ())::float8 as total_grupo
        from g left join cu on cu.chave = g.chave
       order by g.faturamento desc, g.rotulo`,
  )
}

/** Universo do salao: comandas fechadas no periodo, lidas da funcao de faturamento (denominador proprio, nao pedidos). */
export async function totalComandas(exec: Executor, j: Janela): Promise<TotalVendas> {
  const r = await consultarUm<TotalVendas>(
    exec,
    sql`select coalesce(sum(vendas), 0)::int as pedidos, coalesce(sum(produtos_centavos), 0)::float8 as faturamento
          from public.faturamento_periodo(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date)
         where origem = 'salao'`,
  )
  return r!
}

export interface Rotulado { id: string; nome: string }

/** Grupos de opcao da loja (viram dimensoes 'opcao:<id>': Tamanho, Sabor, Adicional...). */
export async function gruposOpcaoDaLoja(exec: Executor, lojaIds: string[]): Promise<Rotulado[]> {
  return consultar<Rotulado>(
    exec,
    sql`select id, nome from public.grupos_opcoes
         where loja_id = any(${lojaIds}::uuid[]) and ativo order by ordem, nome`,
  )
}

export interface OpcaoDoGrupo { grupo_id: string; nome: string }
/** Opcoes ativas por grupo (valores dos filtros de opcao). */
export async function opcoesPorGrupo(exec: Executor, lojaIds: string[]): Promise<OpcaoDoGrupo[]> {
  return consultar<OpcaoDoGrupo>(
    exec,
    sql`select grupo_id, nome from public.opcoes
         where loja_id = any(${lojaIds}::uuid[]) and ativo order by grupo_id, ordem, nome`,
  )
}

/** Motoboys ativos da loja (valores do filtro de motoboy). */
export async function motoboysDaLoja(exec: Executor, lojaIds: string[]): Promise<Rotulado[]> {
  return consultar<Rotulado>(
    exec,
    sql`select id, nome from public.motoboys where loja_id = any(${lojaIds}::uuid[]) and ativo order by nome`,
  )
}

/** Motoboys da conta (uma entrada por pessoa, mesmo atendendo varias lojas) nas lojas pedidas. */
export async function motoboysDaConta(exec: Executor, lojaIds: string[]): Promise<Rotulado[]> {
  return consultar<Rotulado>(
    exec,
    sql`select mc.id, mc.nome from public.motoboys_conta mc
         where exists (select 1 from public.motoboys m
                        where m.motoboy_conta_id = mc.id and m.loja_id = any(${lojaIds}::uuid[]) and m.ativo)
         order by mc.nome, mc.id`,
  )
}

/** Lojas pedidas (valores da dimensao "Loja" no modo consolidado). */
export async function lojasPorIds(exec: Executor, lojaIds: string[]): Promise<Rotulado[]> {
  return consultar<Rotulado>(
    exec,
    sql`select id, nome from public.lojas where id = any(${lojaIds}::uuid[]) order by nome, id`,
  )
}

/** Categorias da loja (valores do filtro de categoria). */
export async function categoriasDaLoja(exec: Executor, lojaIds: string[]): Promise<{ nome: string }[]> {
  return consultar<{ nome: string }>(
    exec,
    sql`select nome from public.categorias where loja_id = any(${lojaIds}::uuid[]) order by nome`,
  )
}

export interface FormaLinha {
  forma: string
  transacoes: number
  valor: number
}

/**
 * Formas de pagamento: vendas lancadas no caixa (forma informada) + Pix online conciliado
 * (`pagamentos.pago`) de pedidos que NAO tiveram venda no caixa (evita contar duas vezes)
 * + pedidos entregues pela forma do pedido + fiado recebido (pela baixa).
 */
export async function formasPagamento(exec: Executor, j: Janela): Promise<FormaLinha[]> {
  return consultar<FormaLinha>(
    exec,
    sql`select forma, count(*)::int as transacoes, sum(valor)::float8 as valor
          from (
            select m.forma_pagamento as forma, m.valor_centavos as valor
              from public.movimentos_caixa m
             where m.loja_id = any(${j.lojaIds}::uuid[]) and m.tipo = 'venda'
               and m.criado_em >= ${j.inicio} and m.criado_em < ${j.fim}
            union all
            select 'pix', coalesce(g.valor_pedido_centavos, g.valor_centavos)
              from public.pagamentos g
             where g.loja_id = any(${j.lojaIds}::uuid[]) and g.status = 'pago'
               and g.pago_em >= ${j.inicio} and g.pago_em < ${j.fim}
               and not exists (
                 select 1 from public.movimentos_caixa m2
                  where m2.loja_id = g.loja_id and m2.pedido_id = g.pedido_id and m2.tipo = 'venda')
            union all
            -- Delivery/retirada entregue, pela forma escolhida no pedido (data da entrega). Fica de
            -- fora: fiado (entra pela baixa), pedido ja lancado no caixa e pedido com Pix online
            -- (cobertos pelos ramos de cima).
            select coalesce(p.forma_pagamento, 'outro'), p.total_centavos
              from public.pedidos p
             where p.loja_id = any(${j.lojaIds}::uuid[]) and p.status = 'entregue' and p.fiado_em is null
               and coalesce(p.entregue_em, p.atualizado_em) >= ${j.inicio}
               and coalesce(p.entregue_em, p.atualizado_em) < ${j.fim}
               and not exists (select 1 from public.movimentos_caixa m3
                                where m3.loja_id = p.loja_id and m3.pedido_id = p.id and m3.tipo = 'venda')
               and not exists (select 1 from public.pagamentos g3
                                where g3.loja_id = p.loja_id and g3.pedido_id = p.id and g3.status = 'pago')
            union all
            -- Fiado recebido: pela data da baixa, na forma escolhida na baixa.
            select f.fiado_baixa_forma, f.total_centavos
              from public.pedidos f
             where f.loja_id = any(${j.lojaIds}::uuid[]) and f.fiado_baixa_em >= ${j.inicio} and f.fiado_baixa_em < ${j.fim}
          ) t
         group by forma
         order by valor desc, forma`,
  )
}

export interface CancelamentoTotais {
  pedidos: number
  problemas: number
  cancelados: number
  valor_perdido: number
  valor_cancelado: number
}

export async function cancelamentoTotais(exec: Executor, j: Janela): Promise<CancelamentoTotais> {
  const r = await consultarUm<CancelamentoTotais>(
    exec,
    sql`select count(*)::int as pedidos,
               (count(*) filter (where status = 'problema'))::int as problemas,
               (count(*) filter (where status = 'cancelado'))::int as cancelados,
               coalesce(sum(total_centavos) filter (where status = 'problema'), 0)::float8
                 as valor_perdido,
               coalesce(sum(total_centavos) filter (where status = 'cancelado'), 0)::float8
                 as valor_cancelado
          from public.pedidos
         where loja_id = any(${j.lojaIds}::uuid[]) and status <> 'rascunho'
           and criado_em >= ${j.inicio} and criado_em < ${j.fim}`,
  )
  return r!
}

export interface MotivoLinha {
  motivo: string
  pedidos: number
  valor: number
}

/** Motivo normalizado (trim + minusculas) para agrupar variacoes de digitacao. */
export async function motivosProblema(
  exec: Executor, j: Janela, limite: number, status: 'problema' | 'cancelado' = 'problema',
): Promise<MotivoLinha[]> {
  return consultar<MotivoLinha>(
    exec,
    sql`select lower(btrim(problema_motivo)) as motivo,
               count(*)::int as pedidos,
               sum(total_centavos)::float8 as valor
          from public.pedidos
         where loja_id = any(${j.lojaIds}::uuid[]) and status = ${status}::status_pedido
           and criado_em >= ${j.inicio} and criado_em < ${j.fim}
         group by 1
         order by pedidos desc, valor desc, motivo
         limit ${limite}`,
  )
}

export interface CoorteLinha {
  coorte: string
  offset: number
  clientes: number
}

/**
 * Coortes mensais (mes SP do primeiro pedido valido do cliente) cuja estreia cai no periodo,
 * com clientes ativos em cada mes seguinte (offset 0..12). Pedido valido = nem rascunho nem
 * problema. Retorna so contagens (sem id de cliente).
 */
export async function coortes(exec: Executor, lojaIds: string[], de: string, ate: string): Promise<CoorteLinha[]> {
  return consultar<CoorteLinha>(
    exec,
    sql`with atividade as (
          select cliente_id,
                 date_trunc('month', criado_em at time zone ${TZ})::date as mes
            from public.pedidos
           where loja_id = any(${lojaIds}::uuid[]) and cliente_id is not null
             and status not in ('rascunho', 'problema', 'cancelado')
           group by 1, 2
        ), estreia as (
          select cliente_id, min(mes) as coorte from atividade group by 1
        )
        select to_char(e.coorte, 'YYYY-MM') as coorte,
               ((extract(year from a.mes) - extract(year from e.coorte)) * 12
                 + extract(month from a.mes) - extract(month from e.coorte))::int as "offset",
               count(*)::int as clientes
          from estreia e
          join atividade a on a.cliente_id = e.cliente_id
         where e.coorte >= date_trunc('month', ${de}::date)::date
           and e.coorte <= date_trunc('month', ${ate}::date)::date
           and a.mes <= (e.coorte + interval '12 months')::date
         group by 1, 2
         order by 1, 2`,
  )
}

export interface PonteLinha {
  produtos_pedidos: number
  produtos_salao: number
  taxa: number
  sinais: number
  a_devolver: number
  vendas_diretas: number
  fiado_recebido: number
  fiado_das_vendas: number
}

/**
 * Parcelas do faturamento e da ponte ate o caixa. Faturamento, produtos e taxa vem da funcao
 * `faturamento_periodo` (fonte unica, a mesma do Dashboard). As demais parcelas sao dinheiro que o
 * caixa ve e o faturamento nao: sinal/Pix antecipado, venda lancada direto, fiado recebido.
 * Pedidos pela data de criacao; fiado e venda direta pela data do movimento.
 */
export async function ponteCaixa(exec: Executor, j: Janela): Promise<PonteLinha> {
  const r = await consultarUm<PonteLinha>(
    exec,
    sql`with f as (
          select coalesce(sum(produtos_centavos) filter (where origem = 'pedido'), 0) as produtos_pedidos,
                 coalesce(sum(produtos_centavos) filter (where origem = 'salao'), 0) as produtos_salao,
                 coalesce(sum(taxa_entrega_centavos), 0) as taxa
            from public.faturamento_periodo(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date)),
        fd as (
          select coalesce(sum(p.total_centavos), 0) as valor
            from public.faturamento_base(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date) b
            join public.pedidos p on p.id = b.ref_id and b.origem = 'pedido'
           where p.fiado_em is not null),
        ant as (
          select coalesce(sum(x.recebido) filter (where x.status in ('novo', 'em_preparo', 'pronto', 'saiu_entrega', 'problema', 'cancelado')), 0) as sinais,
                 coalesce(sum(x.recebido) filter (where x.status in ('problema', 'cancelado')), 0) as a_devolver
            from (
              select p.status::text as status, least(p.total_centavos, greatest(p.sinal_centavos, g.pago)) as recebido
                from public.pedidos p
                left join lateral (
                  select coalesce(sum(coalesce(y.valor_pedido_centavos, y.valor_centavos)), 0) as pago
                    from public.pagamentos y
                   where y.loja_id = p.loja_id and y.pedido_id = p.id and y.status = 'pago') g on true
               where p.loja_id = any(${j.lojaIds}::uuid[]) and p.fiado_em is null
                 and p.criado_em >= ${j.inicio} and p.criado_em < ${j.fim}) x),
        vd as (
          select coalesce(sum(valor_centavos), 0) as valor
            from public.movimentos_caixa
           where loja_id = any(${j.lojaIds}::uuid[]) and tipo = 'venda' and pedido_id is null
             and criado_em >= ${j.inicio} and criado_em < ${j.fim}),
        fr as (
          select coalesce(sum(total_centavos), 0) as valor
            from public.pedidos
           where loja_id = any(${j.lojaIds}::uuid[]) and fiado_baixa_em >= ${j.inicio} and fiado_baixa_em < ${j.fim})
        select f.produtos_pedidos::float8, f.produtos_salao::float8, f.taxa::float8,
               ant.sinais::float8, ant.a_devolver::float8, vd.valor::float8 as vendas_diretas,
               fr.valor::float8 as fiado_recebido, fd.valor::float8 as fiado_das_vendas
          from f, fd, ant, vd, fr`,
  )
  return r!
}
