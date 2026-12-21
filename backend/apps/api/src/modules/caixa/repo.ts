// Acesso a dados do modulo caixa: SO via @whaviso/shared/db, sempre com sql`...` (parametrizado).
// Toda consulta filtra por loja_id (multi-tenant). Nenhum dado pessoal e selecionado ou logado.
import { consultar, consultarUm, sql, sqlBruto, type Consulta, type Executor } from '@whaviso/shared/db'
import type { FormaPagamento, TipoMovimentoCaixa } from './schemas'

const TS = (col: string): Consulta =>
  sqlBruto(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`)

export interface CaixaLinha {
  id: string
  status: 'aberto' | 'fechado'
  aberto_por_user_id: string
  aberto_em: string
  contar_desde: string | null
  saldo_inicial_centavos: number
  fechado_por_user_id: string | null
  fechado_em: string | null
  saldo_informado_centavos: number | null
  saldo_calculado_centavos: number | null
  diferenca_centavos: number | null
  observacoes: string | null
}

export interface MovimentoLinha {
  id: string
  caixa_id: string
  tipo: TipoMovimentoCaixa
  forma_pagamento: FormaPagamento | null
  valor_centavos: number
  pedido_id: string | null
  motivo: string | null
  criado_por_user_id: string
  criado_em: string
}

export interface TotaisLinha {
  total_vendas: number
  total_suprimentos: number
  total_sangrias: number
  total_ajustes: number
  venda_dinheiro: number
  venda_credito: number
  venda_debito: number
  venda_pix: number
  venda_outro: number
  /** Vendas lançadas pelo fechamento de comanda do salão (chave `comanda:<id>`). */
  venda_salao: number
  qtd: number
}

const COLS_CAIXA = sqlBruto(
  `id, status, aberto_por_user_id, saldo_inicial_centavos, fechado_por_user_id,
   saldo_informado_centavos, saldo_calculado_centavos, diferenca_centavos, observacoes`,
)
const SAIDA_CAIXA = sql`${COLS_CAIXA}, ${TS('aberto_em')} as aberto_em, ${TS('contar_desde')} as contar_desde,
  ${TS('fechado_em')} as fechado_em`

export async function obterSessaoAberta(exec: Executor, lojaId: string) {
  return consultarUm<CaixaLinha>(
    exec,
    sql`select ${SAIDA_CAIXA} from public.caixas
         where loja_id = ${lojaId} and status = 'aberto'`,
  )
}

/** Caixa fechado mais recente da loja (o último fechamento), ou null se nunca fechou um. */
export async function obterUltimoFechado(exec: Executor, lojaId: string) {
  return consultarUm<CaixaLinha>(
    exec,
    sql`select ${SAIDA_CAIXA} from public.caixas
         where loja_id = ${lojaId} and status = 'fechado'
         order by fechado_em desc, id limit 1`,
  )
}

export async function obterCaixa(exec: Executor, lojaId: string, id: string) {
  return consultarUm<CaixaLinha>(
    exec,
    sql`select ${SAIDA_CAIXA} from public.caixas where id = ${id} and loja_id = ${lojaId}`,
  )
}

/**
 * Trava a linha do caixa na transacao e devolve o status atual. Rode ANTES de lancar um movimento:
 * `fechar` tambem toca essa linha (UPDATE), entao os dois serializam no row lock e o movimento
 * nunca cai num caixa fechado concorrentemente. Null = caixa inexistente.
 */
export async function travarCaixa(exec: Executor, lojaId: string, id: string) {
  return consultarUm<{ status: 'aberto' | 'fechado' }>(
    exec,
    sql`select status from public.caixas
         where id = ${id} and loja_id = ${lojaId} for update`,
  )
}

export async function abrir(
  exec: Executor,
  lojaId: string,
  d: { abertoPor: string; saldoInicial: number; contarDesde: Date },
) {
  return consultarUm<CaixaLinha>(
    exec,
    sql`insert into public.caixas (loja_id, aberto_por_user_id, saldo_inicial_centavos, contar_desde)
        values (${lojaId}, ${d.abertoPor}, ${d.saldoInicial}, ${d.contarDesde})
        returning ${SAIDA_CAIXA}`,
  )
}

export async function pedidoDaLoja(exec: Executor, lojaId: string, pedidoId: string) {
  return consultarUm<{ id: string }>(
    exec,
    sql`select id from public.pedidos where id = ${pedidoId} and loja_id = ${lojaId}`,
  )
}

const COLS_MOV = sqlBruto(
  `id, caixa_id, tipo, forma_pagamento, valor_centavos, pedido_id, motivo, criado_por_user_id`,
)
const SAIDA_MOV = sql`${COLS_MOV}, ${TS('criado_em')} as criado_em`

/**
 * Insere um movimento. Com `chaveIdempotencia`, o reenvio da mesma chave (duplo-clique/retry) e
 * no-op: o `on conflict do nothing` nao grava a 2a linha e o fallback devolve o movimento original,
 * tornando o lancamento idempotente. Sem chave, insere sempre (indice parcial nao se aplica a null).
 */
export async function inserirMovimento(
  exec: Executor,
  lojaId: string,
  caixaId: string,
  m: {
    tipo: TipoMovimentoCaixa
    formaPagamento: FormaPagamento | null
    valor: number
    pedidoId: string | null
    motivo: string | null
    criadoPor: string
    chaveIdempotencia: string | null
  },
): Promise<{ movimento: MovimentoLinha; criado: boolean }> {
  const inserido = await consultarUm<MovimentoLinha>(
    exec,
    sql`insert into public.movimentos_caixa
          (loja_id, caixa_id, tipo, forma_pagamento, valor_centavos, pedido_id, motivo,
           criado_por_user_id, chave_idempotencia)
        values (${lojaId}, ${caixaId}, ${m.tipo}, ${m.formaPagamento}, ${m.valor},
                ${m.pedidoId}, ${m.motivo}, ${m.criadoPor}, ${m.chaveIdempotencia})
        on conflict (loja_id, chave_idempotencia) where chave_idempotencia is not null do nothing
        returning ${SAIDA_MOV}`,
  )
  if (inserido) return { movimento: inserido, criado: true }
  // Conflito: ja havia um movimento com esta chave. Devolve o original (idempotente), sem novo evento.
  const existente = await consultarUm<MovimentoLinha>(
    exec,
    sql`select ${SAIDA_MOV} from public.movimentos_caixa
         where loja_id = ${lojaId} and chave_idempotencia = ${m.chaveIdempotencia}`,
  )
  return { movimento: existente!, criado: false }
}

/** Teto de movimentos devolvidos no relatorio (os totais saem de `totais`, nao desta lista). */
const LIMITE_MOVIMENTOS = 1000

export async function listarMovimentos(exec: Executor, lojaId: string, caixaId: string) {
  return consultar<MovimentoLinha>(
    exec,
    sql`select id, caixa_id, tipo, forma_pagamento, valor_centavos, pedido_id, motivo,
               criado_por_user_id, ${TS('criado_em')} as criado_em
          from public.movimentos_caixa
         where caixa_id = ${caixaId} and loja_id = ${lojaId}
         order by criado_em, id
         limit ${LIMITE_MOVIMENTOS}`,
  )
}

export async function totais(exec: Executor, lojaId: string, caixaId: string) {
  const r = await consultarUm<TotaisLinha>(
    exec,
    sql`select
          coalesce(sum(valor_centavos) filter (where tipo = 'venda'), 0)::int as total_vendas,
          coalesce(sum(valor_centavos) filter (where tipo = 'suprimento'), 0)::int as total_suprimentos,
          coalesce(sum(valor_centavos) filter (where tipo = 'sangria'), 0)::int as total_sangrias,
          coalesce(sum(valor_centavos) filter (where tipo = 'ajuste'), 0)::int as total_ajustes,
          coalesce(sum(valor_centavos) filter (where tipo = 'venda' and forma_pagamento = 'dinheiro'), 0)::int as venda_dinheiro,
          coalesce(sum(valor_centavos) filter (where tipo = 'venda' and forma_pagamento = 'credito'), 0)::int as venda_credito,
          coalesce(sum(valor_centavos) filter (where tipo = 'venda' and forma_pagamento = 'debito'), 0)::int as venda_debito,
          coalesce(sum(valor_centavos) filter (where tipo = 'venda' and forma_pagamento = 'pix'), 0)::int as venda_pix,
          coalesce(sum(valor_centavos) filter (where tipo = 'venda' and forma_pagamento = 'outro'), 0)::int as venda_outro,
          coalesce(sum(valor_centavos) filter (where tipo = 'venda' and chave_idempotencia like 'comanda:%'), 0)::int as venda_salao,
          count(*)::int as qtd
        from public.movimentos_caixa
       where caixa_id = ${caixaId} and loja_id = ${lojaId}`,
  )
  return r!
}

export async function fechar(
  exec: Executor,
  lojaId: string,
  id: string,
  d: {
    fechadoPor: string
    saldoInformado: number
    saldoCalculado: number
    diferenca: number
    observacoes: string | null
  },
) {
  // UPDATE condicionado a status = 'aberto': barra corrida (duas requisicoes de fechamento).
  return consultarUm<CaixaLinha>(
    exec,
    sql`update public.caixas
           set status = 'fechado', fechado_por_user_id = ${d.fechadoPor}, fechado_em = now(),
               saldo_informado_centavos = ${d.saldoInformado}, saldo_calculado_centavos = ${d.saldoCalculado},
               diferenca_centavos = ${d.diferenca}, observacoes = ${d.observacoes}
         where id = ${id} and loja_id = ${lojaId} and status = 'aberto'
         returning ${SAIDA_CAIXA}`,
  )
}

/** Auditoria sem PII (tabela eventos). `detalhes` so carrega ids e metadados nao sensiveis. */
export async function registrarEvento(
  exec: Executor,
  e: { lojaId: string; tipo: string; entidade: string; entidadeId: string; detalhes: object },
) {
  await consultar(
    exec,
    sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
        values (${e.lojaId}, ${e.tipo}, ${e.entidade}, ${e.entidadeId}, 'loja',
                ${JSON.stringify(e.detalhes)}::jsonb)`,
  )
}

export type TotaisFormas = Record<FormaPagamento, number>

const FORMAS_ZERO = (): TotaisFormas => ({ dinheiro: 0, credito: 0, debito: 0, pix: 0, outro: 0 })

/**
 * Pedidos de delivery/retirada pagos dentro do turno e ainda NAO lancados no caixa (sem dupla
 * contagem com movimentos_caixa.pedido_id). Pago = entregue (data da entrega) ou pagamento online
 * confirmado (data do pagamento). Pedido fiado fica de fora: entra pela baixa. Forma ausente =
 * 'pix' se pagou online; entregue sem forma e sem pagamento fica FORA do recebido (`semForma`).
 */
export async function pedidosPagosNoTurno(exec: Executor, lojaId: string, inicio: Date, fim: Date) {
  // Cada pedido entra em até três parcelas, e a soma delas é o total, nunca mais:
  //  - parcela online: o que foi pago por Pix (o sinal da encomenda, ou o total), na data do pagamento;
  //  - parcela do sinal à mão: o sinal que o dono registrou (dinheiro, Pix, cartão) menos o que já veio
  //    por Pix online, no dia em que registrou e na forma em que entrou;
  //  - parcela do restante: total menos as duas parcelas acima, na data da entrega, na forma do pedido.
  // Assim o sinal entra uma vez só, no dia e na forma certos, e o restante entra na entrega.
  // `status` separa o que vale de pedido ja entregue do sinal/Pix de pedido ainda nao entregue
  // (encomenda): o aviso do caixa nao pode dizer "entregues" para o segundo.
  const linhas = await consultar<{ forma: FormaPagamento | 'sem_forma'; valor: number; qtd: number; valor_ent: number | null; qtd_ent: number | null }>(
    exec,
    sql`with base as (
          select p.total_centavos as total, p.status, p.forma_pagamento, p.entregue_em, p.atualizado_em,
                 least(p.total_centavos, g.pago) as pago, g.pago_em, p.sinal_forma, p.sinal_em,
                 case when p.sinal_forma is null then 0
                      else greatest(0, least(p.total_centavos, p.sinal_centavos) - least(p.total_centavos, g.pago)) end as sinal_mao
            from public.pedidos p
            left join lateral (
              select coalesce(sum(coalesce(x.valor_pedido_centavos, x.valor_centavos)), 0) as pago, max(x.pago_em) as pago_em
                from public.pagamentos x
               where x.loja_id = p.loja_id and x.pedido_id = p.id and x.status = 'pago') g on true
           where p.loja_id = ${lojaId} and p.status not in ('rascunho', 'problema', 'cancelado')
             and p.fiado_em is null
             and not exists (select 1 from public.movimentos_caixa m
                              where m.loja_id = p.loja_id and m.pedido_id = p.id and m.tipo = 'venda')
        )
        select forma, sum(valor)::float8 as valor, sum(qtd)::int as qtd,
               sum(valor) filter (where status = 'entregue')::float8 as valor_ent,
               sum(qtd) filter (where status = 'entregue')::int as qtd_ent
          from (
          select 'pix' as forma, pago as valor, 1 as qtd, status
            from base
           where pago > 0 and pago_em >= ${inicio} and pago_em < ${fim}
          union all
          select sinal_forma as forma, sinal_mao as valor, case when pago = 0 then 1 else 0 end as qtd, status
            from base
           where sinal_mao > 0 and sinal_em >= ${inicio} and sinal_em < ${fim}
          union all
          select coalesce(forma_pagamento, 'sem_forma') as forma, total - pago - sinal_mao as valor,
                 case when pago = 0 and sinal_mao = 0 then 1 else 0 end as qtd, status
            from base
           where status = 'entregue' and total - pago - sinal_mao > 0
             and coalesce(entregue_em, atualizado_em) >= ${inicio}
             and coalesce(entregue_em, atualizado_em) < ${fim}
        ) t group by forma`,
  )
  const porForma = FORMAS_ZERO()
  let qtd = 0
  let qtdEntregues = 0
  let totalEntregues = 0
  const semForma = { qtd: 0, total: 0 }
  for (const l of linhas) {
    // Entregue sem forma de pagamento e sem pagamento online: ninguém sabe se foi pago, então não é "recebido".
    if (l.forma === 'sem_forma') {
      semForma.qtd += l.qtd
      semForma.total += l.valor
      continue
    }
    porForma[l.forma] += l.valor
    qtd += l.qtd
    qtdEntregues += l.qtd_ent ?? 0
    totalEntregues += l.valor_ent ?? 0
  }
  return { porForma, qtd, qtdEntregues, totalEntregues, semForma }
}

/**
 * Pedidos marcados como `problema` (ou `cancelado`, conforme `status`) no turno: ficam FORA do total recebido (o dinheiro não é contado
 * como venda). Aparecem à parte para o dono saber que o pedido existe. `pago_online` é a parte que já
 * tinha pagamento online confirmado (Pix pago): esse dinheiro entrou de verdade e pode precisar de devolução.
 * Mesma janela de data dos pedidos pagos (pagamento, entrega ou última atualização).
 */
export async function problemasNoTurno(
  exec: Executor, lojaId: string, inicio: Date, fim: Date, status: 'problema' | 'cancelado' = 'problema',
) {
  const r = await consultarUm<{ qtd: number; total: number; pago_online: number; sinal: number; qtd_com_valor: number }>(
    exec,
    sql`select count(*)::int as qtd,
               coalesce(sum(p.total_centavos), 0)::float8 as total,
               coalesce(sum(least(p.total_centavos, g.pago)) filter (where g.pago_em is not null), 0)::float8 as pago_online,
               -- Sinal da encomenda mora em pedidos.sinal_centavos e inclui o que veio por Pix (que ja
               -- esta em pago_online). Soma so o que ficou de fora do Pix, para nao contar duas vezes.
               coalesce(sum(greatest(0, least(p.total_centavos, p.sinal_centavos) - least(p.total_centavos, g.pago))), 0)::float8 as sinal,
               -- Pedidos que têm dinheiro recebido (Pix ou sinal) a devolver.
               (count(*) filter (where g.pago_em is not null or p.sinal_centavos > 0))::int as qtd_com_valor
          from public.pedidos p
          left join lateral (
            select max(x.pago_em) as pago_em, coalesce(sum(coalesce(x.valor_pedido_centavos, x.valor_centavos)), 0) as pago from public.pagamentos x
             where x.loja_id = p.loja_id and x.pedido_id = p.id and x.status = 'pago') g on true
         where p.loja_id = ${lojaId} and p.status = ${status}::status_pedido and p.fiado_em is null
           and coalesce(g.pago_em, p.entregue_em, p.atualizado_em) >= ${inicio}
           and coalesce(g.pago_em, p.entregue_em, p.atualizado_em) < ${fim}`,
  )
  return { qtd: r!.qtd, total: r!.total, pagoOnline: r!.pago_online, sinal: r!.sinal, qtdComValor: r!.qtd_com_valor }
}

/** Fiado recebido (baixa) no turno, por forma de pagamento escolhida na baixa. */
export async function fiadoRecebidoNoTurno(exec: Executor, lojaId: string, inicio: Date, fim: Date) {
  const linhas = await consultar<{ forma: FormaPagamento; valor: number }>(
    exec,
    sql`select fiado_baixa_forma as forma, sum(total_centavos)::float8 as valor
          from public.pedidos
         where loja_id = ${lojaId} and fiado_baixa_em >= ${inicio} and fiado_baixa_em < ${fim}
         group by 1`,
  )
  const porForma = FORMAS_ZERO()
  for (const l of linhas) porForma[l.forma] += l.valor
  return porForma
}

/**
 * Fiado marcado no turno, a parte dele que já foi paga (baixa) e o fiado total em aberto da loja, com a
 * contagem. A regra do que é dívida (pedido em problema ou cancelado não é) mora na função
 * `fiado_pedidos` do banco, a mesma da ficha do cliente.
 */
export async function fiadoResumo(exec: Executor, lojaId: string, inicio: Date, fim: Date) {
  const r = await consultarUm<{ marcado: number; quitado: number; em_aberto: number; qtd_aberto: number }>(
    exec,
    sql`select coalesce(sum(total_centavos) filter (where fiado_em >= ${inicio} and fiado_em < ${fim}), 0)::float8 as marcado,
               coalesce(sum(total_centavos) filter (where fiado_em >= ${inicio} and fiado_em < ${fim} and fiado_baixa_em is not null), 0)::float8 as quitado,
               coalesce(sum(total_centavos) filter (where fiado_baixa_em is null), 0)::float8 as em_aberto,
               (count(*) filter (where fiado_baixa_em is null))::int as qtd_aberto
          from public.fiado_pedidos(${lojaId})`,
  )
  return r!
}

/**
 * Pedidos ainda abertos agora (novo, em preparo, pronto, saiu para entrega), sem os fiados: o fiado
 * já aparece à parte. É o que passa para o próximo turno (joana-r12-005).
 */
export async function pedidosAbertos(exec: Executor, lojaId: string) {
  const r = await consultarUm<{ qtd: number; total: number }>(
    exec,
    sql`select count(*)::int as qtd, coalesce(sum(total_centavos), 0)::float8 as total
          from public.pedidos
         where loja_id = ${lojaId} and fiado_em is null
           and status in ('novo', 'em_preparo', 'pronto', 'saiu_entrega')`,
  )
  return { qtd: r!.qtd, total: r!.total }
}

/**
 * Dinheiro que está com motoboys. `entregue`: dinheiro de entregas feitas por motoboy no turno (já conta no
 * esperado da gaveta, mas só chega quando o motoboy devolve). `naRua`: pedidos em dinheiro ainda em corrida
 * despachada agora, e quantas corridas estão na rua. Mesma conta do restante do pedido em pedidosPagosNoTurno.
 */
export async function dinheiroComMotoboys(exec: Executor, lojaId: string, inicio: Date, fim: Date) {
  const e = await consultarUm<{ qtd: number; total: number }>(
    exec,
    sql`select count(*)::int as qtd,
               coalesce(sum(p.total_centavos - least(p.total_centavos, g.pago)
                 - case when p.sinal_forma is null then 0
                        else greatest(0, least(p.total_centavos, p.sinal_centavos) - least(p.total_centavos, g.pago)) end), 0)::float8 as total
          from public.pedidos p
          left join lateral (
            select coalesce(sum(coalesce(x.valor_pedido_centavos, x.valor_centavos)), 0) as pago
              from public.pagamentos x
             where x.loja_id = p.loja_id and x.pedido_id = p.id and x.status = 'pago') g on true
         where p.loja_id = ${lojaId} and p.status = 'entregue' and p.fiado_em is null
           and p.motoboy_id is not null and p.forma_pagamento = 'dinheiro'
           and coalesce(p.entregue_em, p.atualizado_em) >= ${inicio} and coalesce(p.entregue_em, p.atualizado_em) < ${fim}
           and not exists (select 1 from public.movimentos_caixa m
                            where m.loja_id = p.loja_id and m.pedido_id = p.id and m.tipo = 'venda')`,
  )
  const r = await consultarUm<{ corridas: number; total: number }>(
    exec,
    sql`select (select count(*) from public.corridas c where c.loja_id = ${lojaId} and c.status = 'despachada')::int as corridas,
               coalesce((select sum(p.total_centavos) from public.pedidos p
                          where p.loja_id = ${lojaId} and p.status = 'saiu_entrega' and p.fiado_em is null
                            and p.motoboy_id is not null and p.forma_pagamento = 'dinheiro'), 0)::float8 as total`,
  )
  return { entregasQtd: e!.qtd, entregueTotal: e!.total, naRuaCorridas: r!.corridas, naRuaTotal: r!.total }
}

/**
 * Pedidos com problema ainda não resolvidos (status problema, fiado ou não). Não se sobrepõem a
 * `pedidosAbertos` (status diferente) nem ao fiado em aberto (que exclui problema). Cancelados têm status próprio e ficam fora.
 */
export async function pedidosProblemaAbertos(exec: Executor, lojaId: string) {
  const r = await consultarUm<{ qtd: number; total: number; codigos: string[] }>(
    exec,
    sql`select count(*)::int as qtd, coalesce(sum(total_centavos), 0)::float8 as total,
               coalesce((array_agg(codigo order by codigo))[1:10], '{}') as codigos
          from public.pedidos
         where loja_id = ${lojaId} and status = 'problema'`,
  )
  return { qtd: r!.qtd, total: r!.total, codigos: r!.codigos }
}

export interface FiadoLinha {
  pedido_id: string
  codigo: string
  cliente_id: string | null
  cliente_nome: string | null
  total_centavos: number
  fiado_em: string
}

/**
 * Quem deve: o fiado em aberto (função `fiado_em_aberto`), do mais antigo ao mais novo. Nome do cliente so para exibir.
 * Pedido em `problema` (entrega que falhou) nao e divida: sai da lista e volta se o dono o reabrir.
 */
export async function listarFiado(exec: Executor, lojaId: string, clienteId?: string) {
  return consultar<FiadoLinha>(
    exec,
    sql`select f.pedido_id, f.codigo, f.cliente_id, c.nome as cliente_nome, f.total_centavos,
               ${TS('f.fiado_em')} as fiado_em
          from public.fiado_em_aberto(${lojaId}, ${clienteId ?? null}::uuid) f
          left join public.clientes c on c.id = f.cliente_id and c.loja_id = ${lojaId}
         order by f.fiado_em, f.pedido_id
         limit 500`,
  )
}

export interface FiadoCandidatoLinha {
  pedido_id: string
  codigo: string
  cliente_nome: string | null
  total_centavos: number
  criado_em: string
}

/** Pedidos dos ultimos 14 dias que ainda podem virar fiado (nao pagos online, nao lancados, nao fiado). */
export async function listarCandidatosFiado(exec: Executor, lojaId: string) {
  return consultar<FiadoCandidatoLinha>(
    exec,
    sql`select p.id as pedido_id, p.codigo, c.nome as cliente_nome, p.total_centavos,
               ${TS('p.criado_em')} as criado_em
          from public.pedidos p
          left join public.clientes c on c.id = p.cliente_id and c.loja_id = p.loja_id
         where p.loja_id = ${lojaId} and p.status not in ('rascunho', 'problema', 'cancelado')
           and p.fiado_em is null and p.criado_em >= now() - interval '14 days'
           and not exists (select 1 from public.movimentos_caixa m
                            where m.loja_id = p.loja_id and m.pedido_id = p.id and m.tipo = 'venda')
           and not exists (select 1 from public.pagamentos x
                            where x.loja_id = p.loja_id and x.pedido_id = p.id and x.status = 'pago')
         order by p.criado_em desc
         limit 50`,
  )
}

export type MarcarFiado =
  | { ok: true; fiado_em: string }
  | { ok: false; motivo: 'nao_encontrado' | 'ja_fiado' | 'ja_pago' | 'status_invalido' }

/** Marca o pedido como fiado. Confere o estado e grava na mesma instrucao (barra corrida). */
export async function marcarFiado(exec: Executor, lojaId: string, pedidoId: string): Promise<MarcarFiado> {
  const atual = await consultarUm<{ status: string; fiado_em: string | null; pago: boolean }>(
    exec,
    sql`select p.status::text as status, p.fiado_em::text as fiado_em,
               (exists (select 1 from public.movimentos_caixa m
                         where m.loja_id = p.loja_id and m.pedido_id = p.id and m.tipo = 'venda')
                or exists (select 1 from public.pagamentos x
                            where x.loja_id = p.loja_id and x.pedido_id = p.id and x.status = 'pago')) as pago
          from public.pedidos p where p.id = ${pedidoId} and p.loja_id = ${lojaId} for update`,
  )
  if (!atual) return { ok: false, motivo: 'nao_encontrado' }
  if (atual.fiado_em) return { ok: false, motivo: 'ja_fiado' }
  if (atual.status === 'rascunho' || atual.status === 'problema' || atual.status === 'cancelado') return { ok: false, motivo: 'status_invalido' }
  if (atual.pago) return { ok: false, motivo: 'ja_pago' }
  const r = await consultarUm<{ fiado_em: string }>(
    exec,
    sql`update public.pedidos set fiado_em = now() where id = ${pedidoId} and loja_id = ${lojaId}
        returning ${TS('fiado_em')} as fiado_em`,
  )
  return { ok: true, fiado_em: r!.fiado_em }
}

export type BaixaFiado =
  | { ok: true; fiado_em: string; fiado_baixa_em: string }
  | { ok: false; motivo: 'nao_encontrado' | 'sem_divida' }

/** Da baixa no fiado: so se o pedido esta no fiado em aberto (função `fiado_em_aberto`). */
export async function baixarFiado(
  exec: Executor, lojaId: string, pedidoId: string, forma: FormaPagamento,
): Promise<BaixaFiado> {
  const r = await consultarUm<{ fiado_em: string; fiado_baixa_em: string }>(
    exec,
    sql`update public.pedidos set fiado_baixa_em = now(), fiado_baixa_forma = ${forma}
         where id = ${pedidoId} and loja_id = ${lojaId}
           and id in (select pedido_id from public.fiado_em_aberto(${lojaId}))
        returning ${TS('fiado_em')} as fiado_em, ${TS('fiado_baixa_em')} as fiado_baixa_em`,
  )
  if (r) return { ok: true, ...r }
  const existe = await pedidoDaLoja(exec, lojaId, pedidoId)
  return { ok: false, motivo: existe ? 'sem_divida' : 'nao_encontrado' }
}

/**
 * Início da janela "antes da abertura": o fechamento do caixa anterior da loja. Sem caixa anterior,
 * o começo do dia em America/Sao_Paulo. Assim o pedido entregue com o caixa fechado entra no próximo
 * caixa, e o que um caixa anterior já contou não volta (o caixa anterior termina no próprio fechamento).
 */
export async function limiteAntesDaAbertura(exec: Executor, lojaId: string, caixa: { id: string | null; aberto_em: string | Date }) {
  const r = await consultarUm<{ limite: Date }>(
    exec,
    sql`select coalesce(
               (select max(c.fechado_em) from public.caixas c
                 where c.loja_id = ${lojaId} and c.id is distinct from ${caixa.id}::uuid
                   and c.status = 'fechado' and c.fechado_em <= ${caixa.aberto_em}::timestamptz),
               date_trunc('day', ${caixa.aberto_em}::timestamptz at time zone 'America/Sao_Paulo')
                 at time zone 'America/Sao_Paulo') as limite`,
  )
  return r!.limite
}

/** Define o início da contagem do turno (inclui os pedidos de antes da abertura). Só caixa aberto. */
export async function definirContarDesde(exec: Executor, lojaId: string, id: string, desde: Date) {
  return consultarUm<CaixaLinha>(
    exec,
    sql`update public.caixas set contar_desde = ${desde}
         where id = ${id} and loja_id = ${lojaId} and status = 'aberto'
         returning ${SAIDA_CAIXA}`,
  )
}
