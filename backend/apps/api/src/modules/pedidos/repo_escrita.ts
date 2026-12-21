// Escrita do modulo (dono de pedidos, itens_pedido, itens_pedido_opcoes), SQL parametrizado.
// Sem DELETE (nao ha grant): linha removida = itens_pedido.cancelado = true.
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'
import type { FormaPagamento, ModalidadePedido, StatusPedido } from '@whaviso/shared/contracts'
import type { LinhaMontada } from './montador'

export interface PedidoTravado {
  id: string
  codigo: string
  status: StatusPedido
  modalidade: ModalidadePedido
  motoboy_id: string | null
  entrega_por_aplicativo: boolean
}

/**
 * Trava varias linhas de pedido na transacao (FOR UPDATE, ordenado por id para evitar deadlock) e
 * devolve id/codigo/status/modalidade de cada uma. So os pedidos da loja ativa. Base da transicao
 * em lote (POST /transicao).
 */
export async function travarPedidos(exec: Executor, lojaId: string, ids: readonly string[]) {
  return consultar<PedidoTravado>(
    exec,
    sql`select id, codigo, status, modalidade, motoboy_id, entrega_por_aplicativo from public.pedidos
         where loja_id = ${lojaId} and id = any(${[...ids]}::uuid[])
         order by id for update`,
  )
}

/**
 * Proximo codigo `SIGLA-AAMMDD-NNN` do dia (sequencia diaria por loja). A sigla da loja e unica na
 * conta, entao o codigo nao repete entre lojas da mesma conta. Pedido antigo (`AAMMDD-NNN`, sem
 * sigla) nao entra na sequencia nova. Conflito = retry no chamador.
 */
export async function proximoCodigo(exec: Executor, lojaId: string, aammdd: string): Promise<string> {
  const loja = await consultarUm<{ sigla: string }>(exec, sql`select sigla from public.lojas where id = ${lojaId}`)
  const prefixo = `${loja?.sigla ?? 'LJ'}-${aammdd}`
  // LIKE de prefixo usa o indice pedidos_codigo_loja_prefixo (so varre os pedidos do dia). Ordena por
  // tamanho antes do texto para o "1000" vir depois do "999" (o padding e de 3 digitos, nao um teto).
  const r = await consultarUm<{ codigo: string }>(
    exec,
    sql`select codigo from public.pedidos
         where loja_id = ${lojaId} and codigo like ${prefixo} || '-%'
         order by length(codigo) desc, codigo desc
         limit 1`,
  )
  const ultimo = r ? Number.parseInt(r.codigo.slice(prefixo.length + 1), 10) : 0
  const n = (Number.isFinite(ultimo) ? ultimo : 0) + 1
  return `${prefixo}-${String(n).padStart(3, '0')}`
}

export interface PedidoNovo {
  lojaId: string
  clienteId: string
  enderecoId: string | null
  /** Zona de entrega casada pelo endereco (bairro, poligono ou raio); null = fora da area ou retirada. */
  zonaId?: string | null
  modalidade: ModalidadePedido
  codigo: string
  subtotal: number
  taxa: number
  total: number
  formaPagamento: FormaPagamento | null
  trocoPara: number | null
  fiado: boolean
  observacao: string | null
  agendadoPara: string | null
  sinalCentavos: number
  /** Forma do sinal já recebido na criação (dinheiro, Pix, cartão). Null sem sinal. */
  sinalForma?: FormaPagamento | null
  chaveIdempotencia: string | null
}

/** Bairro e coordenadas do endereco, para casar a zona de entrega do pedido. */
export async function localDoEndereco(exec: Executor, lojaId: string, enderecoId: string) {
  return consultarUm<{
    bairro: string | null; lat: number | null; lng: number | null
    logradouro: string; numero: string | null; cidade: string | null; uf: string | null; cep: string | null
  }>(
    exec,
    sql`select bairro, lat::float8 as lat, lng::float8 as lng, logradouro, numero, cidade, uf, cep
          from public.enderecos
         where id = ${enderecoId} and loja_id = ${lojaId}`,
  )
}

/** Pedido ja criado com esta chave de idempotencia (ou null). So a loja ativa. */
export async function pedidoPorChave(exec: Executor, lojaId: string, chave: string) {
  return consultarUm<{ id: string }>(
    exec,
    sql`select id from public.pedidos
         where loja_id = ${lojaId} and chave_idempotencia = ${chave}`,
  )
}

/**
 * Insere o pedido. Com `chaveIdempotencia`, o reenvio da mesma chave (duplo-clique/retry) e no-op: o
 * `on conflict do nothing` nao grava a 2a linha e o fallback devolve o pedido original (`criado:false`),
 * evitando duplicar estoque/faturamento. Sem chave, insere sempre (o indice parcial nao se aplica a
 * null). A colisao do codigo diario (indice pedidos_codigo_loja) NAO e coberta por este on conflict:
 * continua estourando como unique para o retry do chamador tratar.
 */
export async function inserirPedido(
  exec: Executor,
  p: PedidoNovo,
): Promise<{ id: string; criado: boolean }> {
  const inserido = await consultarUm<{ id: string }>(
    exec,
    sql`insert into public.pedidos
          (loja_id, cliente_id, endereco_id, codigo, status, origem, modalidade,
           subtotal_centavos, taxa_entrega_centavos, total_centavos,
           forma_pagamento, troco_para_centavos, observacao, agendado_para, sinal_centavos, sinal_forma, sinal_em, chave_idempotencia, fiado_em, zona_id)
        values (${p.lojaId}, ${p.clienteId}, ${p.enderecoId}, ${p.codigo}, 'novo', 'manual',
                ${p.modalidade}::modalidade_pedido, ${p.subtotal}, ${p.taxa}, ${p.total},
                ${p.formaPagamento}, ${p.trocoPara}, ${p.observacao}, ${p.agendadoPara}::timestamptz,
                ${p.sinalCentavos}, ${p.sinalForma ?? null}, case when ${p.sinalForma ?? null}::text is not null then now() end, ${p.chaveIdempotencia}, case when ${p.fiado}::boolean then now() end,
                ${p.zonaId ?? null})
        on conflict (loja_id, chave_idempotencia) where chave_idempotencia is not null do nothing
        returning id`,
  )
  if (inserido) return { id: inserido.id, criado: true }
  // Conflito de idempotencia: ja havia um pedido com esta chave. Devolve o original (sem reprocessar).
  const existente = await pedidoPorChave(exec, p.lojaId, p.chaveIdempotencia!)
  if (!existente) throw new Error('insert de pedido sem retorno')
  return { id: existente.id, criado: false }
}

export async function inserirLinha(exec: Executor, lojaId: string, pedidoId: string, l: LinhaMontada) {
  const r = await consultarUm<{ id: string }>(
    exec,
    sql`insert into public.itens_pedido
          (pedido_id, loja_id, item_id, nome_snapshot, preco_unitario_centavos, quantidade,
           total_centavos, observacao, criado_em)
        values (${pedidoId}, ${lojaId}, ${l.item_id}, ${l.nome_snapshot}, ${l.preco_unitario_centavos},
                ${l.quantidade}, ${l.total_centavos}, ${l.observacao}, clock_timestamp())
        returning id`,
  )
  if (!r) throw new Error('insert de item sem retorno')
  if (l.opcoes.length === 0) return
  // Uma ida ao banco para todas as opcoes da linha (unnest preserva a ordem das posicoes).
  await consultar(
    exec,
    sql`insert into public.itens_pedido_opcoes
          (item_pedido_id, loja_id, opcao_id, grupo_nome_snapshot, nome_snapshot, preco_centavos, criado_em)
        select ${r.id}, ${lojaId}, o.opcao_id, o.grupo_nome, o.nome, o.preco, clock_timestamp()
          from unnest(${l.opcoes.map((o) => o.opcao_id)}::uuid[], ${l.opcoes.map((o) => o.grupo_nome_snapshot)}::text[],
                      ${l.opcoes.map((o) => o.nome_snapshot)}::text[], ${l.opcoes.map((o) => o.preco_centavos)}::int[])
               with ordinality as o(opcao_id, grupo_nome, nome, preco, ord)
         order by o.ord`,
  )
}

export async function marcarUsoEndereco(exec: Executor, lojaId: string, enderecoId: string) {
  await consultar(
    exec,
    sql`update public.enderecos set ultimo_uso_em = now() where id = ${enderecoId} and loja_id = ${lojaId}`,
  )
}

/** Troca de status com otimismo: so aplica se o status ainda e `de`. null = alguem mudou antes. */
export async function atualizarStatus(
  exec: Executor,
  lojaId: string,
  id: string,
  de: StatusPedido,
  para: StatusPedido,
  motivo: string | null,
  autor: { userId: string } | null = null,
) {
  return consultarUm<{ id: string }>(
    exec,
    sql`update public.pedidos
           set status = ${para}::status_pedido,
               problema_motivo = case when ${para}::status_pedido in ('problema', 'cancelado') then ${motivo}
                                      else problema_motivo end,
               problema_em = case when ${para}::status_pedido in ('problema', 'cancelado') then now() else problema_em end,
               problema_por_user_id = case when ${para}::status_pedido in ('problema', 'cancelado') then ${autor?.userId ?? null}::uuid
                                           else problema_por_user_id end,
               -- Entregue para Problema mantém a hora da entrega: o motoboy foi, então o acerto paga a
               -- entrega no mesmo valor antes e depois de fechar. Sair de Entregue ou de Problema para
               -- outra etapa desfaz a entrega.
               entregue_em = case when ${para}::status_pedido = 'entregue' then now()
                                  when ${para}::status_pedido not in ('problema', 'cancelado')
                                       and ${de}::status_pedido in ('entregue', 'problema', 'cancelado') then null
                                  else entregue_em end
         where id = ${id} and loja_id = ${lojaId} and status = ${de}::status_pedido
        returning id`,
  )
}

/**
 * A forma de pagamento é obrigatória na entrega. Grava a forma escolhida no toque (ou o fiado) e
 * devolve se o pedido ficou com forma, fiado ou pagamento registrado. Chamar antes de `atualizarStatus`
 * na mesma transação: sem forma, o chamador recusa e a transação desfaz.
 */
export async function registrarFormaNaEntrega(
  exec: Executor,
  lojaId: string,
  pedidoId: string,
  forma: FormaPagamento | 'fiado' | undefined,
): Promise<boolean> {
  const fiado = forma === 'fiado'
  const real = forma && !fiado ? forma : null
  const r = await consultarUm<{ ok: boolean }>(
    exec,
    sql`update public.pedidos p
           set forma_pagamento = coalesce(${real}::text, p.forma_pagamento),
               troco_para_centavos = case when ${real}::text is not null
                                           and ${real}::text <> 'dinheiro' then null
                                          else p.troco_para_centavos end,
               fiado_em = case when ${fiado} and p.fiado_em is null then now() else p.fiado_em end
         where p.id = ${pedidoId} and p.loja_id = ${lojaId}
     returning (p.forma_pagamento is not null or p.fiado_em is not null
                or exists (select 1 from public.movimentos_caixa m
                            where m.loja_id = p.loja_id and m.pedido_id = p.id and m.tipo = 'venda')
                or exists (select 1 from public.pagamentos x
                            where x.loja_id = p.loja_id and x.pedido_id = p.id and x.status = 'pago')) as ok`,
  )
  return r?.ok ?? false
}

/**
 * Mantem o acerto do motoboy coerente quando o pedido cruza a fronteira de `entregue`. O ledger e
 * append-only, entao nao se apaga a linha `entrega`: voltar de entregue lanca um ajuste NEGATIVO que
 * zera o valor do pedido, e entregar de novo lanca o ajuste positivo que o devolve. So age quando a
 * entrega ja foi materializada no ledger (o acerto materializa sob demanda). Idempotente pelo saldo.
 */
export async function ajustarAcertoDoPedido(
  exec: Executor,
  l: { lojaId: string; pedidoId: string; codigo: string; para: StatusPedido; userId: string },
): Promise<void> {
  const ent = await consultarUm<{ motoboy_id: string; valor: number; saldo: number; regime: string }>(
    exec,
    sql`select e.motoboy_id::text as motoboy_id, e.valor_centavos as valor,
               (select m.regime_pagamento::text from public.motoboys m where m.id = e.motoboy_id) as regime,
               (select coalesce(sum(valor_centavos), 0)::int from public.motoboy_lancamentos
                 where loja_id = ${l.lojaId} and pedido_id = ${l.pedidoId}) as saldo
          from public.motoboy_lancamentos e
         where e.loja_id = ${l.lojaId} and e.pedido_id = ${l.pedidoId} and e.tipo = 'entrega'`,
  )
  if (!ent && l.para === 'entregue') {
    // O pedido virou entregue: o lancamento nasce agora, com a data real da entrega (o acerto por saldo
    // nao depende de o dono abrir a tela).
    await consultar(
      exec,
      sql`insert into public.motoboy_lancamentos (loja_id, motoboy_id, data, tipo, pedido_id, valor_centavos)
          select p.loja_id, p.motoboy_id, (coalesce(p.entregue_em, now()) at time zone 'America/Sao_Paulo')::date,
                 'entrega', p.id, coalesce(p.valor_motoboy_centavos, z.valor_motoboy_centavos, 0)
            from public.pedidos p
            join public.motoboys m on m.id = p.motoboy_id and m.loja_id = p.loja_id
            left join public.zonas_entrega z on z.id = p.zona_id and z.loja_id = p.loja_id
           where p.id = ${l.pedidoId} and p.loja_id = ${l.lojaId} and p.motoboy_id is not null
          on conflict (pedido_id) where tipo = 'entrega' do nothing`,
    )
    return
  }
  if (!ent || ent.valor === 0) return
  // Fixo puro não paga por entrega: o estorno não vira ajuste negativo. O dia sem entrega já sai do
  // fixo porque o acerto só conta dia com entrega que ainda vale.
  if (ent.regime === 'fixo') return
  const entregue = l.para === 'entregue'
  if (!entregue && ent.saldo > 0) {
    await inserirAjusteDoPedido(exec, l, ent.motoboy_id, -ent.saldo, `Entrega ${l.codigo} desfeita: o pedido saiu de Entregue`)
  } else if (entregue && ent.saldo === 0) {
    await inserirAjusteDoPedido(exec, l, ent.motoboy_id, ent.valor, `Entrega ${l.codigo} refeita: o pedido voltou a Entregue`)
  }
}

async function inserirAjusteDoPedido(
  exec: Executor,
  l: { lojaId: string; pedidoId: string; userId: string },
  motoboyId: string,
  valor: number,
  descricao: string,
): Promise<void> {
  await consultar(
    exec,
    sql`insert into public.motoboy_lancamentos
          (loja_id, motoboy_id, data, tipo, pedido_id, valor_centavos, descricao, criado_por_user_id)
        values (${l.lojaId}, ${motoboyId}::uuid,
                -- Hoje (SP). O saldo do acerto olha acerto_id, entao o estorno entra no proximo pagamento.
                (now() at time zone 'America/Sao_Paulo')::date,
                'ajuste', ${l.pedidoId}, ${valor}, ${descricao}, ${l.userId})`,
  )
}

/** Cancela a linha (so se ativa e do pedido/loja). null = nao existe ou ja cancelada. */
export async function cancelarLinha(exec: Executor, lojaId: string, pedidoId: string, itemId: string) {
  return consultarUm<{ id: string }>(
    exec,
    sql`update public.itens_pedido set cancelado = true
         where id = ${itemId} and pedido_id = ${pedidoId} and loja_id = ${lojaId} and not cancelado
        returning id`,
  )
}

export async function contarLinhasAtivas(exec: Executor, lojaId: string, pedidoId: string): Promise<number> {
  const r = await consultarUm<{ n: number }>(
    exec,
    sql`select count(*)::int as n from public.itens_pedido
         where pedido_id = ${pedidoId} and loja_id = ${lojaId} and not cancelado`,
  )
  return r?.n ?? 0
}

/** Recalcula subtotal e total a partir das linhas ativas (total = subtotal + taxa). */
export async function recalcularTotais(exec: Executor, lojaId: string, pedidoId: string) {
  await consultar(
    exec,
    sql`update public.pedidos p
           set subtotal_centavos = s.soma,
               total_centavos = s.soma + p.taxa_entrega_centavos
          from (select coalesce(sum(total_centavos), 0)::int as soma from public.itens_pedido
                 where pedido_id = ${pedidoId} and loja_id = ${lojaId} and not cancelado) s
         where p.id = ${pedidoId} and p.loja_id = ${lojaId}`,
  )
}

export async function registrarEvento(
  exec: Executor,
  e: { lojaId: string; tipo: string; pedidoId: string; detalhes: Record<string, unknown> },
) {
  await consultar(
    exec,
    sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
        values (${e.lojaId}, ${e.tipo}, 'pedido', ${e.pedidoId}, 'loja', ${JSON.stringify(e.detalhes)}::jsonb)`,
  )
}

export interface SaldoItem {
  id: string
  controla_estoque: boolean
  quantidade_disponivel: number | null
}

/**
 * Trava as linhas de item (FOR UPDATE) e devolve o saldo de contagem de cada uma. ORDER BY id =
 * a MESMA ordem em que o trigger de baixa (0080) adquire os locks, para nao gerar deadlock entre a
 * recusa preventiva e a baixa, nem entre efetivacoes concorrentes. Base da recusa por estoque na
 * efetivacao do pedido (historia 03, regra 3). So os itens da loja ativa.
 */
export async function travarSaldoItens(
  exec: Executor,
  lojaId: string,
  itemIds: readonly string[],
): Promise<SaldoItem[]> {
  if (itemIds.length === 0) return []
  return consultar<SaldoItem>(
    exec,
    sql`select id, controla_estoque, quantidade_disponivel from public.itens
         where loja_id = ${lojaId} and id = any(${[...itemIds]}::uuid[])
         order by id for update`,
  )
}

/** Trava a linha do pedido na transacao (FOR UPDATE) e devolve o status atual. */
export async function travarPedido(exec: Executor, lojaId: string, id: string) {
  return consultarUm<{ status: StatusPedido }>(
    exec,
    sql`select status from public.pedidos where id = ${id} and loja_id = ${lojaId} for update`,
  )
}

/**
 * Grava o sinal recebido, com a forma e o instante. O caixa conta o sinal no dia e na forma em que
 * entrou. Sinal zero limpa a forma. null = pedido nao existe na loja.
 */
export async function gravarSinal(exec: Executor, lojaId: string, id: string, sinal: number, forma: FormaPagamento) {
  return consultarUm<{ id: string }>(
    exec,
    sql`update public.pedidos set sinal_centavos = ${sinal},
               sinal_forma = case when ${sinal}::int > 0 then ${forma}::text end,
               sinal_em = case when ${sinal}::int > 0 then now() end
         where id = ${id} and loja_id = ${lojaId} returning id`,
  )
}
