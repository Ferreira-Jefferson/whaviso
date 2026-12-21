// Acesso a dados do dashboard (read-model): SO SELECT, via @whaviso/shared/db com sql`...`
// (parametrizado). Toda consulta filtra por loja_id (multi-tenant) e agrega no banco. Le
// pedidos, itens_pedido e conversas diretamente (sem importar o codigo desses modulos). Nenhum
// dado pessoal (telefone, nome de cliente, endereco) e selecionado.
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'
import { TZ } from '@whaviso/shared/datas'

export interface Janela {
  lojaIds: string[]
  inicio: Date
  fim: Date
  /** Datas de negócio de SP (ate inclusivo): entram nas funções de faturamento do banco. */
  de: string
  ate: string
}

export interface ResumoLinha {
  total: number
  novo: number
  em_preparo: number
  pronto: number
  saiu_entrega: number
  entregue: number
  problema: number
  cancelado: number
  whatsapp: number
  ifood: number
  outro: number
  manual: number
  entrega: number
  retirada: number
  fat_andamento: number
  minutos_medio: number | null
}

/** Uma passada em pedidos. `rascunho` (fora do kanban) nunca conta. */
export async function resumo(exec: Executor, j: Janela): Promise<ResumoLinha> {
  const r = await consultarUm<ResumoLinha>(
    exec,
    sql`select count(*)::int as total,
               (count(*) filter (where status = 'novo'))::int as novo,
               (count(*) filter (where status = 'em_preparo'))::int as em_preparo,
               (count(*) filter (where status = 'pronto'))::int as pronto,
               (count(*) filter (where status = 'saiu_entrega'))::int as saiu_entrega,
               (count(*) filter (where status = 'entregue'))::int as entregue,
               (count(*) filter (where status = 'problema'))::int as problema,
               (count(*) filter (where status = 'cancelado'))::int as cancelado,
               (count(*) filter (where origem = 'whatsapp'))::int as whatsapp,
               (count(*) filter (where origem = 'ifood'))::int as ifood,
               (count(*) filter (where origem = 'manual'))::int as manual,
               (count(*) filter (where origem = 'outro'))::int as outro,
               (count(*) filter (where modalidade = 'entrega'))::int as entrega,
               (count(*) filter (where modalidade = 'retirada'))::int as retirada,
               coalesce(sum(subtotal_centavos) filter (where status in ('novo', 'em_preparo', 'pronto', 'saiu_entrega')), 0)::float8
                 as fat_andamento,
               -- entregue_em antes de criado_em é dado incoerente: sai da média (duração negativa quebra o contrato).
               (avg(extract(epoch from (entregue_em - criado_em)) / 60.0)
                  filter (where status = 'entregue' and entregue_em is not null and entregue_em >= criado_em))::float8
                 as minutos_medio
          from public.pedidos
         where loja_id = any(${j.lojaIds}::uuid[]) and status <> 'rascunho'
           and criado_em >= ${j.inicio} and criado_em < ${j.fim}`,
  )
  return r!
}

export interface FaturamentoLinha {
  /** Produtos dos pedidos entregues (sem taxa de entrega). */
  pedidos: number
  /** Produtos das comandas fechadas do salao. */
  salao: number
  /** Taxa de entrega dos pedidos entregues: linha a parte, fora do faturamento. */
  taxa: number
  entregues: number
  comandas: number
}

/**
 * Faturamento do periodo pela funcao `faturamento_periodo` do banco: a mesma regra dos Relatorios e dos
 * Mais vendidos (pedidos entregues + comandas fechadas, dia civil de SP, produtos e taxa separados).
 */
export async function faturamento(exec: Executor, j: Janela): Promise<FaturamentoLinha> {
  const r = await consultarUm<FaturamentoLinha>(
    exec,
    sql`select coalesce(sum(produtos_centavos) filter (where origem = 'pedido'), 0)::float8 as pedidos,
               coalesce(sum(produtos_centavos) filter (where origem = 'salao'), 0)::float8 as salao,
               coalesce(sum(taxa_entrega_centavos), 0)::float8 as taxa,
               coalesce(sum(vendas) filter (where origem = 'pedido'), 0)::int as entregues,
               coalesce(sum(vendas) filter (where origem = 'salao'), 0)::int as comandas
          from public.faturamento_periodo(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date)`,
  )
  return r!
}

export interface DiaLinha {
  data: string
  pedidos: number
  entregues: number
  faturamento: number
}

/** Serie por dia civil de SP; dias sem pedido vem com zero (generate_series). */
export async function seriePorDia(exec: Executor, j: Janela, de: string, ate: string): Promise<DiaLinha[]> {
  return consultar<DiaLinha>(
    exec,
    sql`select to_char(d.dia, 'YYYY-MM-DD') as data,
               coalesce(a.pedidos, 0)::int as pedidos,
               coalesce(a.entregues, 0)::int as entregues,
               coalesce(f.faturamento, 0)::float8 as faturamento
          from generate_series(${de}::date, ${ate}::date, interval '1 day') as d(dia)
          left join (
            select (criado_em at time zone ${TZ})::date as dia,
                   count(*) as pedidos,
                   count(*) filter (where status = 'entregue') as entregues
              from public.pedidos
             where loja_id = any(${j.lojaIds}::uuid[]) and status <> 'rascunho'
               and criado_em >= ${j.inicio} and criado_em < ${j.fim}
             group by 1
          ) a on a.dia = d.dia::date
          left join (
            select dia, sum(produtos_centavos) as faturamento
              from public.faturamento_periodo(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date)
             group by 1
          ) f on f.dia = d.dia::date
         order by d.dia`,
  )
}

export interface HoraLinha {
  hora: number
  pedidos: number
  faturamento: number
}

/** Serie por hora do dia (0..23, relogio de SP) somada no periodo; horas vazias vem com zero. */
export async function seriePorHora(exec: Executor, j: Janela): Promise<HoraLinha[]> {
  return consultar<HoraLinha>(
    exec,
    sql`select h.hora::int as hora,
               coalesce(a.pedidos, 0)::int as pedidos,
               coalesce(f.faturamento, 0)::float8 as faturamento
          from generate_series(0, 23) as h(hora)
          left join (
            select extract(hour from criado_em at time zone ${TZ})::int as hora, count(*) as pedidos
              from public.pedidos
             where loja_id = any(${j.lojaIds}::uuid[]) and status <> 'rascunho'
               and criado_em >= ${j.inicio} and criado_em < ${j.fim}
             group by 1
          ) a on a.hora = h.hora
          left join (
            select hora, sum(produtos_centavos) as faturamento
              from public.faturamento_periodo(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date)
             group by 1
          ) f on f.hora = h.hora
         order by h.hora`,
  )
}

export interface TopItemLinha {
  nome: string
  quantidade: number
  receita: number
}

/**
 * Itens mais vendidos, na mesma base do faturamento: as vendas de `faturamento_base` (pedidos ENTREGUES e
 * comandas FECHADAS do salao). Pedido em andamento ou cancelado nao entra.
 */
export async function topItens(exec: Executor, j: Janela, limite: number): Promise<TopItemLinha[]> {
  return consultar<TopItemLinha>(
    exec,
    sql`with base as (
          select origem, ref_id from public.faturamento_base(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date))
        select v.nome,
               sum(v.quantidade)::int as quantidade,
               sum(v.receita)::float8 as receita
          from (
            select i.nome_snapshot as nome, i.quantidade, i.total_centavos as receita
              from public.itens_pedido i
              join base b on b.origem = 'pedido' and b.ref_id = i.pedido_id
             where not i.cancelado
            union all
            select ci.nome_item as nome, ci.quantidade, ci.quantidade * ci.preco_unitario_centavos as receita
              from public.comanda_itens ci
              join base b on b.origem = 'salao' and b.ref_id = ci.comanda_id
          ) v
         group by v.nome
         order by quantidade desc, nome
         limit ${limite}`,
  )
}

export interface ConversasLinha {
  abertas: number
  em_humano: number
  p_ia: number
  p_humano: number
  p_encerrada: number
}

export async function conversas(exec: Executor, j: Janela): Promise<ConversasLinha> {
  const r = await consultarUm<ConversasLinha>(
    exec,
    sql`select (count(*) filter (where status <> 'encerrada'))::int as abertas,
               (count(*) filter (where status = 'humano'))::int as em_humano,
               (count(*) filter (where status = 'ia' and criado_em >= ${j.inicio} and criado_em < ${j.fim}))::int as p_ia,
               (count(*) filter (where status = 'humano' and criado_em >= ${j.inicio} and criado_em < ${j.fim}))::int
                 as p_humano,
               (count(*) filter (where status = 'encerrada' and criado_em >= ${j.inicio} and criado_em < ${j.fim}))::int
                 as p_encerrada
          from public.conversas
         where loja_id = any(${j.lojaIds}::uuid[])
           and (status <> 'encerrada' or (criado_em >= ${j.inicio} and criado_em < ${j.fim}))`,
  )
  return r!
}

export interface LojaLinha {
  loja_id: string
  loja_nome: string
  total: number
  entregues: number
  /** Produtos dos entregues (sem salao). */
  fat_realizado: number
  /** Comandas fechadas do salao da loja no periodo. */
  fat_salao: number
  /** Comandas fechadas do salao no periodo: entram no ticket medio junto com os pedidos entregues. */
  comandas_salao: number
  fat_andamento: number
}

/** Quebra por loja (visao "todas as lojas"): uma linha por loja pedida, mesmo sem pedido no periodo. */
export function porLoja(exec: Executor, j: Janela) {
  return consultar<LojaLinha>(
    exec,
    sql`select l.id as loja_id, l.nome as loja_nome,
               coalesce(p.total, 0)::int as total,
               coalesce(f.entregues, 0)::int as entregues,
               coalesce(f.fat_realizado, 0)::float8 as fat_realizado,
               coalesce(f.fat_salao, 0)::float8 as fat_salao,
               coalesce(f.comandas_salao, 0)::int as comandas_salao,
               coalesce(p.fat_andamento, 0)::float8 as fat_andamento
          from public.lojas l
          left join (
            select loja_id, count(*) as total,
                   coalesce(sum(subtotal_centavos) filter (where status in ('novo', 'em_preparo', 'pronto', 'saiu_entrega')), 0)
                     as fat_andamento
              from public.pedidos
             where status <> 'rascunho' and criado_em >= ${j.inicio} and criado_em < ${j.fim}
             group by loja_id
          ) p on p.loja_id = l.id
          left join (
            select loja_id,
                   sum(vendas) filter (where origem = 'pedido') as entregues,
                   sum(produtos_centavos) filter (where origem = 'pedido') as fat_realizado,
                   sum(produtos_centavos) filter (where origem = 'salao') as fat_salao,
                   sum(vendas) filter (where origem = 'salao') as comandas_salao
              from public.faturamento_periodo(${j.lojaIds}::uuid[], ${j.de}::date, ${j.ate}::date)
             group by loja_id
          ) f on f.loja_id = l.id
         where l.id = any(${j.lojaIds}::uuid[])
         order by l.nome, l.id`,
  )
}

export interface AutonomiaLinha {
  com_conversa: number
  sem_humano: number
}

/** Pedidos do periodo com conversa e quantos cuja conversa nunca teve `humano_desde`. */
export async function autonomia(exec: Executor, j: Janela): Promise<AutonomiaLinha> {
  const r = await consultarUm<AutonomiaLinha>(
    exec,
    sql`select count(*)::int as com_conversa,
               (count(*) filter (where c.humano_desde is null))::int as sem_humano
          from public.pedidos p
          join public.conversas c on c.id = p.conversa_id and c.loja_id = p.loja_id
         where p.loja_id = any(${j.lojaIds}::uuid[]) and p.status <> 'rascunho'
           and p.criado_em >= ${j.inicio} and p.criado_em < ${j.fim}`,
  )
  return r!
}
