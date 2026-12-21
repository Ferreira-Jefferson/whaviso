// Leitura de pedidos e read-models cruzados (cardapio, clientes, enderecos), SO via
// @whaviso/shared/db com sql`...` parametrizado. Toda consulta filtra por loja_id.
import { consultar, consultarUm, sql, sqlBruto, type Consulta, type Executor } from '@whaviso/shared/db'
import { TZ } from '@whaviso/shared/datas'
import type { FormaPagamento, ModalidadePedido, OrigemPedido, SituacaoPagamento, StatusPedido } from '@whaviso/shared/contracts'

export const TS = (col: string): Consulta =>
  sqlBruto(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`)

export { lerCardapio } from '../../shared/cardapio_montador'

// ------------------------------------------------------------ clientes / enderecos (read-model)
export async function clienteDaLoja(exec: Executor, lojaId: string, id: string) {
  return consultarUm<{ id: string }>(
    exec, sql`select id from public.clientes where id = ${id} and loja_id = ${lojaId}`,
  )
}
export async function enderecoAtivoDoCliente(exec: Executor, lojaId: string, clienteId: string, id: string) {
  return consultarUm<{ id: string }>(
    exec,
    sql`select id from public.enderecos
         where id = ${id} and loja_id = ${lojaId} and cliente_id = ${clienteId} and ativo`,
  )
}

// ------------------------------------------------------------ loja (read-model p/ guarda de aceite)
export interface EstadoAceiteLoja {
  /** Pausa em vigor agora: pausada e (sem prazo ou prazo ainda no futuro). */
  pausada_agora: boolean
  pausada_motivo: string | null
  /** Teto de pedidos por janela (NULL = sem limite). */
  capacidade_por_janela: number | null
  /** Pedidos nao-rascunho criados na janela movel (ja descontado o teto). */
  pedidos_na_janela: number
}

/**
 * Estado da loja para decidir se aceita um pedido novo: pausa em vigor e ocupacao da janela movel.
 * Leitura cruzada do modulo pedidos sobre `lojas`/`pedidos` (sem importar o modulo lojas), sempre
 * escopada por loja. O rascunho nao conta para a capacidade (so pedido efetivado ocupa a janela).
 */
/** Serializa o aceite de pedido novo por loja: a checagem de pausa/capacidade e o insert caem na
 *  mesma tx, sem janela entre contar a ocupacao e gravar o pedido. */
export async function travarAceiteLoja(exec: Executor, lojaId: string): Promise<void> {
  await consultar(exec, sql`select pg_advisory_xact_lock(hashtext(${'aceite-loja:' + lojaId}))`)
}

export async function estadoAceiteLoja(exec: Executor, lojaId: string): Promise<EstadoAceiteLoja | null> {
  return consultarUm<EstadoAceiteLoja>(
    exec,
    sql`select
           (l.pausada and (l.pausada_ate is null or l.pausada_ate > now())) as pausada_agora,
           l.pausada_motivo,
           l.capacidade_por_janela,
           -- So conta a janela quando ha teto configurado (sem teto o numero nao e usado).
           case when l.capacidade_por_janela is null then 0
                else (select count(*)::int from public.pedidos p
                       where p.loja_id = l.id and p.status <> 'rascunho'
                         and p.criado_em > now() - make_interval(mins => l.capacidade_janela_minutos))
           end as pedidos_na_janela
         from public.lojas l
        where l.id = ${lojaId}`,
  )
}

// ------------------------------------------------------------ pedidos
export interface CardLinha {
  id: string
  codigo: string
  status: StatusPedido
  origem: OrigemPedido
  modalidade: ModalidadePedido
  total_centavos: number
  qtd_itens: number
  cliente_nome: string | null
  cliente_suspeito: boolean
  cliente_suspeito_motivo: string | null
  problema_motivo: string | null
  problema_em: string | null
  motoboy_nome: string | null
  entrega_por_aplicativo: boolean
  entregue_em: string | null
  corrida_id: string | null
  ordem_parada: number | null
  zona_id: string | null
  forma_pagamento: FormaPagamento | null
  troco_para_centavos: number | null
  fiado: boolean
  observacao: string | null
  endereco_resumo: string | null
  agendado_para: string | null
  sinal_centavos: number
  /** Existe pagamento online (Pix) confirmado para o pedido. */
  pago_online: boolean
  // Dinheiro do pedido, calculado no banco (função dinheiro_do_pedido).
  situacao_pagamento: SituacaoPagamento
  falta_receber_centavos: number
  troco_centavos: number | null
  dinheiro_com_motoboy_centavos: number
  troco_insuficiente: boolean
  /** Bairro do endereco (so para calcular o aviso de fora da area; nao sai no DTO). */
  bairro: string | null
  criado_em: string
  cursor_ts: string
}

export interface CardItemLinha {
  quantidade: number
  nome: string
  opcoes: string[]
  observacao: string | null
}

/** Itens ativos (com as opcoes escolhidas) de varios pedidos, numa ida ao banco. */
export async function itensResumo(exec: Executor, lojaId: string, pedidoIds: readonly string[]) {
  const mapa = new Map<string, CardItemLinha[]>()
  if (pedidoIds.length === 0) return mapa
  const linhas = await consultar<{ pedido_id: string; nome: string; quantidade: number; observacao: string | null; opcoes: string[] }>(
    exec,
    sql`select ip.pedido_id, ip.nome_snapshot as nome, ip.quantidade::int as quantidade, ip.observacao,
               coalesce((select array_agg(o.grupo_nome_snapshot || ': ' || o.nome_snapshot order by o.criado_em, o.id)
                           from public.itens_pedido_opcoes o
                          where o.item_pedido_id = ip.id and o.loja_id = ${lojaId}), '{}') as opcoes
          from public.itens_pedido ip
         where ip.loja_id = ${lojaId} and not ip.cancelado and ip.pedido_id = any(${[...pedidoIds]}::uuid[])
         order by ip.criado_em, ip.id`,
  )
  for (const l of linhas) {
    const a = mapa.get(l.pedido_id) ?? []
    a.push({ quantidade: l.quantidade, nome: l.nome, opcoes: l.opcoes, observacao: l.observacao })
    mapa.set(l.pedido_id, a)
  }
  return mapa
}

// Só a rua e o número: o service junta o bairro (montarResumoEndereco) sem repetir o que a rua já traz.
const RESUMO_ENDERECO = sqlBruto(
  `(select e.logradouro || coalesce(', ' || e.numero, '')
      from public.enderecos e where e.id = p.endereco_id)`,
)
export interface FiltroColuna {
  status: StatusPedido
  modalidade?: ModalidadePedido | undefined
  origem?: OrigemPedido | undefined
  data?: string | undefined
  cursor?: { ts: string; id: string } | undefined
  limite: number
}

/** Coluna do kanban: `entregue` mais recente primeiro; as demais, mais antigas primeiro (fila). */
export async function listarColuna(exec: Executor, lojaId: string, f: FiltroColuna) {
  const desc = f.status === 'entregue'
  const filtroMod = f.modalidade ? sql` and p.modalidade = ${f.modalidade}::modalidade_pedido` : sqlBruto('')
  const filtroOri = f.origem ? sql` and p.origem = ${f.origem}::origem_pedido` : sqlBruto('')
  const filtroData = f.data
    ? // Faixa crua do dia (em TZ) em vez de funcao sobre a coluna: assim o indice e usado.
      sql` and p.criado_em >= (${f.data}::date)::timestamp at time zone ${TZ}
           and p.criado_em < ((${f.data}::date) + 1)::timestamp at time zone ${TZ}`
    : sqlBruto('')
  const cmp = sqlBruto(desc ? '<' : '>')
  const filtroCur = f.cursor
    ? sql` and (p.criado_em, p.id) ${cmp} (${f.cursor.ts}::timestamptz, ${f.cursor.id}::uuid)`
    : sqlBruto('')
  const ordem = sqlBruto(desc ? 'order by p.criado_em desc, p.id desc' : 'order by p.criado_em asc, p.id asc')
  return consultar<CardLinha>(
    exec,
    // Pagina primeiro (CTE), depois conta os itens so dos pedidos da pagina numa agregacao unica.
    sql`with pagina as (
          select p.id, p.codigo, p.status, p.origem, p.modalidade, p.total_centavos,
                 c.nome as cliente_nome, coalesce(c.suspeito, false) as cliente_suspeito, c.suspeito_motivo as cliente_suspeito_motivo, p.problema_motivo, ${TS('p.problema_em')} as problema_em, p.motoboy_nome, p.entrega_por_aplicativo,
                 ${TS('p.entregue_em')} as entregue_em, p.corrida_id,
                 p.ordem_parada::int as ordem_parada, p.zona_id, e.bairro, p.criado_em as criado_ts,
                 p.forma_pagamento, p.troco_para_centavos, (p.fiado_em is not null) as fiado, p.observacao, p.sinal_centavos,
                 exists (select 1 from public.pagamentos pgt where pgt.pedido_id = p.id and pgt.loja_id = p.loja_id and pgt.status = 'pago') as pago_online,
                 dn.situacao_pagamento, dn.falta_receber_centavos, dn.troco_centavos, dn.dinheiro_com_motoboy_centavos, dn.troco_insuficiente,
                 ${RESUMO_ENDERECO} as endereco_resumo, ${TS('p.agendado_para')} as agendado_para
            from public.pedidos p left join public.clientes c on c.id = p.cliente_id
            left join public.enderecos e on e.id = p.endereco_id and e.loja_id = p.loja_id
            cross join lateral public.dinheiro_do_pedido(p) dn
           where p.loja_id = ${lojaId} and p.status = ${f.status}::status_pedido${filtroMod}${filtroOri}${filtroData}${filtroCur}
           ${ordem}
           limit ${f.limite + 1}
        ), qtd as (
          select ip.pedido_id, count(*)::int as n
            from public.itens_pedido ip
           where ip.loja_id = ${lojaId} and not ip.cancelado
             and ip.pedido_id in (select id from pagina)
           group by ip.pedido_id
        )
        select pg.id, pg.codigo, pg.status, pg.origem, pg.modalidade, pg.total_centavos,
               coalesce(q.n, 0) as qtd_itens,
               pg.cliente_nome, pg.cliente_suspeito, pg.cliente_suspeito_motivo, pg.problema_motivo, pg.problema_em, pg.motoboy_nome, pg.entrega_por_aplicativo, pg.entregue_em, pg.corrida_id,
               pg.ordem_parada, pg.zona_id, pg.bairro, pg.forma_pagamento, pg.troco_para_centavos, pg.fiado, pg.observacao,
               pg.sinal_centavos, pg.pago_online,
               pg.situacao_pagamento, pg.falta_receber_centavos, pg.troco_centavos, pg.dinheiro_com_motoboy_centavos, pg.troco_insuficiente, pg.endereco_resumo, pg.agendado_para, t.ts as criado_em, t.ts as cursor_ts
          from pagina pg
          left join qtd q on q.pedido_id = pg.id
          cross join lateral (select ${TS('pg.criado_ts')} as ts) t
         order by ${sqlBruto(desc ? 'pg.criado_ts desc, pg.id desc' : 'pg.criado_ts asc, pg.id asc')}`,
  )
}

/** Encomendas (pedidos com data de entrega) entre dois dias de negocio, mais cedo primeiro. Cancelados ficam de fora: a semana planeja a producao. */
export async function listarEncomendas(exec: Executor, lojaId: string, de: string, ate: string) {
  return consultar<CardLinha>(
    exec,
    sql`select p.id, p.codigo, p.status, p.origem, p.modalidade, p.total_centavos,
               (select count(*)::int from public.itens_pedido ip
                 where ip.pedido_id = p.id and ip.loja_id = ${lojaId} and not ip.cancelado) as qtd_itens,
               c.nome as cliente_nome, coalesce(c.suspeito, false) as cliente_suspeito, c.suspeito_motivo as cliente_suspeito_motivo, p.problema_motivo, ${TS('p.problema_em')} as problema_em, p.motoboy_nome, p.entrega_por_aplicativo,
               ${TS('p.entregue_em')} as entregue_em, p.corrida_id,
               p.ordem_parada::int as ordem_parada, p.zona_id, e.bairro,
               p.forma_pagamento, p.troco_para_centavos, (p.fiado_em is not null) as fiado, p.observacao, p.sinal_centavos,
               exists (select 1 from public.pagamentos pgt where pgt.pedido_id = p.id and pgt.loja_id = p.loja_id and pgt.status = 'pago') as pago_online,
               dn.situacao_pagamento, dn.falta_receber_centavos, dn.troco_centavos, dn.dinheiro_com_motoboy_centavos, dn.troco_insuficiente,
               ${RESUMO_ENDERECO} as endereco_resumo, ${TS('p.agendado_para')} as agendado_para,
               ${TS('p.criado_em')} as criado_em, ${TS('p.criado_em')} as cursor_ts
          from public.pedidos p left join public.clientes c on c.id = p.cliente_id
          left join public.enderecos e on e.id = p.endereco_id and e.loja_id = p.loja_id
          cross join lateral public.dinheiro_do_pedido(p) dn
         where p.loja_id = ${lojaId} and p.status not in ('rascunho', 'cancelado') and p.agendado_para is not null
           and p.agendado_para >= (${de}::date)::timestamp at time zone ${TZ}
           and p.agendado_para < ((${ate}::date) + 1)::timestamp at time zone ${TZ}
         order by p.agendado_para asc, p.id asc
         limit 200`,
  )
}

export interface RegrasEncomenda {
  antecedencia_min_horas: number | null
  sinal_percentual: number | null
}
/** Regras da encomenda da loja (leitura cruzada de agendamento_config; sem linha = sem regra). */
export async function regrasEncomenda(exec: Executor, lojaId: string): Promise<RegrasEncomenda> {
  const r = await consultarUm<RegrasEncomenda>(
    exec,
    sql`select antecedencia_min_horas, sinal_percentual from public.agendamento_config where loja_id = ${lojaId}`,
  )
  return r ?? { antecedencia_min_horas: null, sinal_percentual: null }
}

export interface PedidoLinha {
  id: string
  codigo: string
  status: StatusPedido
  origem: OrigemPedido
  modalidade: ModalidadePedido
  subtotal_centavos: number
  taxa_entrega_centavos: number
  total_centavos: number
  forma_pagamento: FormaPagamento | null
  troco_para_centavos: number | null
  fiado: boolean
  observacao: string | null
  problema_motivo: string | null
  problema_em: string | null
  problema_por: string | null
  entregue_em: string | null
  agendado_para: string | null
  sinal_centavos: number
  situacao_pagamento: SituacaoPagamento
  falta_receber_centavos: number
  troco_centavos: number | null
  dinheiro_com_motoboy_centavos: number
  troco_insuficiente: boolean
  criado_em: string
  atualizado_em: string
  conversa_id: string | null
  zona_id: string | null
  corrida_id: string | null
  ordem_parada: number | null
  motoboy_id: string | null
  motoboy_nome: string | null
  entrega_por_aplicativo: boolean
  cliente_id: string | null
  cliente_nome: string | null
  cliente_suspeito: boolean
  cliente_suspeito_motivo: string | null
  telefone_cifrado: Buffer | null
  endereco_id: string | null
}

export async function obterPedido(exec: Executor, lojaId: string, id: string) {
  return consultarUm<PedidoLinha>(
    exec,
    sql`select p.id, p.codigo, p.status, p.origem, p.modalidade, p.subtotal_centavos,
               p.taxa_entrega_centavos, p.total_centavos, p.forma_pagamento, p.troco_para_centavos,
               (p.fiado_em is not null) as fiado, p.observacao, p.problema_motivo,
               ${TS('p.problema_em')} as problema_em,
               (select i.email from public.plataforma_auth_info(array[p.problema_por_user_id]::uuid[]) i limit 1) as problema_por,
               ${TS('p.entregue_em')} as entregue_em, ${TS('p.agendado_para')} as agendado_para,
               p.sinal_centavos, dn.situacao_pagamento, dn.falta_receber_centavos, dn.troco_centavos, dn.dinheiro_com_motoboy_centavos, dn.troco_insuficiente, ${TS('p.criado_em')} as criado_em,
               ${TS('p.atualizado_em')} as atualizado_em, p.conversa_id, p.zona_id, p.corrida_id,
               p.ordem_parada::int as ordem_parada, p.motoboy_id, p.motoboy_nome, p.entrega_por_aplicativo,
               p.cliente_id, c.nome as cliente_nome, coalesce(c.suspeito, false) as cliente_suspeito, c.suspeito_motivo as cliente_suspeito_motivo, c.telefone_cifrado, p.endereco_id
          from public.pedidos p left join public.clientes c on c.id = p.cliente_id
          cross join lateral public.dinheiro_do_pedido(p) dn
         where p.id = ${id} and p.loja_id = ${lojaId}`,
  )
}

export interface EnderecoLinha {
  id: string
  logradouro: string
  numero: string | null
  complemento: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
  cep: string | null
  referencia: string | null
}

export async function obterEndereco(exec: Executor, lojaId: string, id: string) {
  return consultarUm<EnderecoLinha>(
    exec,
    sql`select id, logradouro, numero, complemento, bairro, cidade, uf::text as uf, cep, referencia
          from public.enderecos where id = ${id} and loja_id = ${lojaId}`,
  )
}

export interface ItemLinha {
  id: string
  item_id: string | null
  nome_snapshot: string
  preco_unitario_centavos: number
  quantidade: number
  total_centavos: number
  observacao: string | null
  cancelado: boolean
}
export interface OpcaoLinha {
  id: string
  item_pedido_id: string
  opcao_id: string | null
  grupo_nome_snapshot: string
  nome_snapshot: string
  preco_centavos: number
}

export async function itensDoPedido(exec: Executor, lojaId: string, pedidoId: string) {
  const itens = await consultar<ItemLinha>(
    exec,
    sql`select id, item_id, nome_snapshot, preco_unitario_centavos, quantidade::int as quantidade,
               total_centavos, observacao, cancelado
          from public.itens_pedido where pedido_id = ${pedidoId} and loja_id = ${lojaId}
         order by criado_em, id`,
  )
  const opcoes = await consultar<OpcaoLinha>(
    exec,
    sql`select o.id, o.item_pedido_id, o.opcao_id, o.grupo_nome_snapshot, o.nome_snapshot, o.preco_centavos
          from public.itens_pedido_opcoes o
          join public.itens_pedido ip on ip.id = o.item_pedido_id
         where ip.pedido_id = ${pedidoId} and o.loja_id = ${lojaId}
         order by o.criado_em, o.id`,
  )
  return { itens, opcoes }
}
