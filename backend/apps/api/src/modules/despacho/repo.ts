// Leitura e escrita do despacho: SO via @whaviso/shared/db, sempre sql`...` parametrizado (SEC-080).
// Tudo filtra/carimba loja_id da loja ativa (nunca do corpo). Sem DELETE.
// Escreve em `pedidos` SOMENTE as colunas de despacho (motoboy_id, motoboy_nome, corrida_id,
// ordem_parada); o `status` do pedido nunca e alterado aqui (fica com o modulo pedidos).
// Leituras cruzadas (read-model): pedidos, enderecos, zonas_entrega, motoboys, pessoas.
import { consultar, consultarUm, sql, sqlBruto, type Consulta, type Executor } from '@whaviso/shared/db'
import type { SituacaoPagamento } from '@whaviso/shared/contracts'

type FormaPagamentoOuFiado = 'dinheiro' | 'credito' | 'debito' | 'pix' | 'outro' | 'fiado'

const TS = (col: string): Consulta =>
  sqlBruto(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`)

type StatusPedidoLinha = 'rascunho' | 'novo' | 'em_preparo' | 'pronto' | 'saiu_entrega' | 'entregue' | 'problema' | 'cancelado'

// ------------------------------------------------------------------------------- motoboys

export interface MotoboyLinha {
  id: string
  nome: string
  ativo: boolean
}

export function buscarMotoboy(ex: Executor, lojaId: string, id: string) {
  return consultarUm<MotoboyLinha>(
    ex,
    sql`select m.id, coalesce(p.nome, m.nome) as nome, m.ativo
          from public.motoboys m left join public.pessoas p on p.id = m.pessoa_id
         where m.id = ${id} and m.loja_id = ${lojaId}`,
  )
}

export interface MotoboySeletorLinha {
  id: string
  nome: string
  veiculo: 'moto' | 'bicicleta' | 'carro' | 'a_pe'
  ativo: boolean
}

/** Read-model do seletor: todos os motoboys da loja (o front filtra ativo). Nome vem de pessoas. */
export function listarMotoboysSeletor(ex: Executor, lojaId: string) {
  return consultar<MotoboySeletorLinha>(
    ex,
    sql`select m.id, coalesce(p.nome, m.nome) as nome, m.veiculo, m.ativo
          from public.motoboys m left join public.pessoas p on p.id = m.pessoa_id
         where m.loja_id = ${lojaId}
         order by nome, m.id`,
  )
}

// ------------------------------------------------------------------------------- pedidos

export interface PedidoLinha {
  id: string
  loja_id: string
  status: StatusPedidoLinha
  modalidade: 'entrega' | 'retirada'
  corrida_id: string | null
  motoboy_id: string | null
}

/**
 * Trava as linhas (ordem por id evita deadlock entre dois operadores). So as das lojas do escopo:
 * uma loja no modo por loja, varias na esteira unica.
 */
export function travarPedidos(ex: Executor, lojas: string[], ids: string[]) {
  return consultar<PedidoLinha>(
    ex,
    sql`select id, loja_id, status, modalidade, corrida_id, motoboy_id
          from public.pedidos
         where loja_id = any(${lojas}::uuid[]) and id = any(${ids}::uuid[])
         order by id
           for update`,
  )
}

/** Modo do despacho da conta dona da loja e as lojas ativas da conta que o usuario enxerga. */
export async function escopoDoDespacho(ex: Executor, lojaId: string, visiveis: string[]) {
  const modo = await consultarUm<{ modo: 'por_loja' | 'esteira_unica' }>(
    ex,
    sql`select c.despacho_modo as modo from public.lojas l join public.contas c on c.id = l.conta_id where l.id = ${lojaId}`,
  )
  const lojas = await consultar<{ id: string; nome: string }>(
    ex,
    sql`select l2.id, l2.nome
          from public.lojas l join public.lojas l2 on l2.conta_id = l.conta_id
         where l.id = ${lojaId} and l2.ativo and (l2.id = ${lojaId} or l2.id = any(${visiveis}::uuid[]))
         order by (l2.id = ${lojaId}) desc, l2.nome, l2.id`,
  )
  return { modo: modo?.modo ?? 'por_loja', lojas }
}

/** Lojas ativas da conta que o usuario NAO alcanca (o modo vale para a conta toda). */
export async function lojasAtivasForaDoEscopo(ex: Executor, lojaId: string, visiveis: string[]): Promise<number> {
  const r = await consultarUm<{ n: number }>(
    ex,
    sql`select count(*)::int as n
          from public.lojas l join public.lojas l2 on l2.conta_id = l.conta_id
         where l.id = ${lojaId} and l2.ativo and not (l2.id = any(${visiveis}::uuid[]))`,
  )
  return r?.n ?? 0
}

export async function gravarModo(ex: Executor, lojaId: string, modo: 'por_loja' | 'esteira_unica') {
  await consultar(
    ex,
    sql`update public.contas set despacho_modo = ${modo}
         where id = (select conta_id from public.lojas where id = ${lojaId})`,
  )
}

/** Corridas abertas com pedidos de mais de uma loja (impedem voltar ao modo por loja). */
export async function corridasMistasAbertas(ex: Executor, lojaId: string): Promise<number> {
  const r = await consultarUm<{ n: number }>(
    ex,
    sql`select count(*)::int as n from (
          select c.id from public.corridas c
            join public.lojas la on la.id = c.loja_id
            join public.pedidos p on p.corrida_id = c.id
           where la.conta_id = (select conta_id from public.lojas where id = ${lojaId})
             and c.status in ('montando', 'despachada')
           group by c.id having count(distinct p.loja_id) > 1) x`,
  )
  return r?.n ?? 0
}

export interface MotoboyDaLoja { id: string; nome: string }

/**
 * O motoboy `motoboyId` na loja `lojaDestino`: ele mesmo, se a linha e da loja, ou a linha ativa
 * da mesma pessoa (motoboys_conta) nessa loja. Nulo se a pessoa nao atende la. So considera
 * linhas das lojas do escopo.
 */
export function motoboyNaLoja(ex: Executor, lojas: string[], motoboyId: string, lojaDestino: string) {
  return consultarUm<MotoboyDaLoja>(
    ex,
    sql`select x.id, coalesce(pe.nome, x.nome) as nome
          from public.motoboys o
          join public.motoboys x on x.loja_id = ${lojaDestino} and x.ativo
               and (x.id = o.id or (o.motoboy_conta_id is not null and x.motoboy_conta_id = o.motoboy_conta_id))
          left join public.pessoas pe on pe.id = x.pessoa_id
         where o.id = ${motoboyId} and o.loja_id = any(${lojas}::uuid[])
         order by (x.id = o.id) desc
         limit 1`,
  )
}

/** Lojas do grupo (alem da propria) em que a pessoa do motoboy nao tem linha ativa. */
export async function lojasSemMotoboy(ex: Executor, lojas: string[], motoboyId: string, lojasAlvo: string[]) {
  const r = await consultar<{ nome: string }>(
    ex,
    sql`select l.nome from public.lojas l
         where l.id = any(${lojasAlvo}::uuid[]) and l.id = any(${lojas}::uuid[])
           and not exists (
             select 1 from public.motoboys o
               join public.motoboys x on x.loja_id = l.id and x.ativo
                    and (x.id = o.id or (o.motoboy_conta_id is not null and x.motoboy_conta_id = o.motoboy_conta_id))
              where o.id = ${motoboyId})
         order by l.nome`,
  )
  return r.map((x) => x.nome)
}

/** Atribui (ou limpa, com null) o motoboy de um pedido; devolve o status para o realtime. */
export function definirMotoboyPedido(
  ex: Executor, lojaId: string, pedidoId: string, motoboy: { id: string; nome: string } | null,
) {
  return consultarUm<{ status: StatusPedidoLinha }>(
    ex,
    sql`update public.pedidos
           set motoboy_id = ${motoboy?.id ?? null}, motoboy_nome = ${motoboy?.nome ?? null}
         where id = ${pedidoId} and loja_id = ${lojaId}
     returning status`,
  )
}

/** Poe o pedido na corrida na parada indicada (e o motoboy da corrida, quando ela ja tem). */
export function entrarNaCorrida(
  ex: Executor, lojaId: string, pedidoId: string, corridaId: string, ordem: number,
  motoboy: { id: string; nome: string } | null,
) {
  const mid = motoboy?.id ?? null
  const mnome = motoboy?.nome ?? null
  return consultarUm<{ status: StatusPedidoLinha }>(
    ex,
    sql`update public.pedidos
           set corrida_id = ${corridaId}, ordem_parada = ${ordem},
               motoboy_id = coalesce(${mid}::uuid, motoboy_id),
               motoboy_nome = case when ${mid}::uuid is null then motoboy_nome else ${mnome}::text end
         where id = ${pedidoId} and loja_id = ${lojaId} and corrida_id is null
     returning status`,
  )
}

/**
 * Libera os pedidos da corrida (ou um so): corrida_id e ordem_parada nulos. O motoboy que veio da
 * corrida sai junto (so se for o mesmo da corrida), para o pedido voltar a "nao atribuido".
 */
export function liberarPedidos(
  ex: Executor, lojas: string[], corridaId: string, motoboyDaCorrida: string | null, pedidoId?: string,
) {
  const mc = motoboyDaCorrida
  const pid = pedidoId ?? null
  // "Mesmo motoboy da corrida" = a mesma pessoa: na esteira unica o pedido de outra loja guarda a
  // linha do motoboy nessa loja, nao a da loja ancora da corrida.
  const doGrupo = sql`(select x.id from public.motoboys o
                         join public.motoboys x on x.id = o.id
                              or (o.motoboy_conta_id is not null and x.motoboy_conta_id = o.motoboy_conta_id)
                        where o.id = ${mc}::uuid)`
  return consultar<{ id: string; status: StatusPedidoLinha; loja_id: string }>(
    ex,
    sql`update public.pedidos
           set corrida_id = null, ordem_parada = null,
               motoboy_nome = case when motoboy_id in ${doGrupo} then null else motoboy_nome end,
               motoboy_id   = case when motoboy_id in ${doGrupo} then null else motoboy_id end
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId}
           and (${pid}::uuid is null or id = ${pid}::uuid)
     returning id, status, loja_id`,
  )
}

/** Regrava ordem_parada 1..n (sem buracos) conforme a ordem atual da corrida. */
export async function renumerarParadas(ex: Executor, lojas: string[], corridaId: string) {
  await consultar(
    ex,
    sql`update public.pedidos p set ordem_parada = n.ord
          from (select id, row_number() over (order by ordem_parada, id)::int as ord
                  from public.pedidos where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId}) n
         where p.id = n.id and p.loja_id = any(${lojas}::uuid[])`,
  )
}

export async function gravarOrdem(ex: Executor, lojas: string[], corridaId: string, ids: string[]) {
  const ordens = ids.map((_, i) => i + 1)
  await consultar(
    ex,
    sql`update public.pedidos p set ordem_parada = v.ord
          from unnest(${ids}::uuid[], ${ordens}::int[]) as v(id, ord)
         where p.id = v.id and p.loja_id = any(${lojas}::uuid[]) and p.corrida_id = ${corridaId}`,
  )
}

/** Propaga o motoboy da corrida a todos os pedidos dela ainda nao entregues. */
export function propagarMotoboy(
  ex: Executor, lojas: string[], corridaId: string, motoboy: { id: string; nome: string },
) {
  // Cada pedido recebe a linha do motoboy NA LOJA DO PEDIDO (o acerto continua certo por loja).
  return consultar<{ id: string; status: StatusPedidoLinha; loja_id: string }>(
    ex,
    sql`update public.pedidos p set motoboy_id = mm.id, motoboy_nome = mm.nome
          from (select distinct on (x.loja_id) x.loja_id, x.id, coalesce(pe.nome, x.nome) as nome
                  from public.motoboys o
                  join public.motoboys x on x.ativo
                       and (x.id = o.id or (o.motoboy_conta_id is not null and x.motoboy_conta_id = o.motoboy_conta_id))
                  left join public.pessoas pe on pe.id = x.pessoa_id
                 where o.id = ${motoboy.id}
                 order by x.loja_id, (x.id = o.id) desc) mm
         where p.loja_id = mm.loja_id and p.loja_id = any(${lojas}::uuid[])
           and p.corrida_id = ${corridaId} and p.status <> 'entregue'
     returning p.id, p.status, p.loja_id`,
  )
}

/**
 * Ao despachar: move os pedidos da corrida de `pronto` para `saiu_entrega` (G2 do despacho). O
 * guarda `status = 'pronto'` espelha a UNICA origem que a maquina de estados do pedido admite para
 * `saiu_entrega` (sem retrocesso; pedido na cozinha nao sai). Idempotente: num novo despacho nenhuma
 * linha casa (ja estao em `saiu_entrega`). Devolve os pedidos movidos (realtime).
 */
export function marcarPedidosSaiuEntrega(ex: Executor, lojas: string[], corridaId: string) {
  return consultar<{ id: string; status: StatusPedidoLinha; loja_id: string }>(
    ex,
    sql`update public.pedidos set status = 'saiu_entrega'
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId} and status = 'pronto'
     returning id, status, loja_id`,
  )
}

/**
 * Depois da saida: o aviso `corrida.motoboy` entrou na fila? O gatilho do banco so enfileira com numero
 * de WhatsApp (do pedido ou conectado na loja) e telefone do motoboy. Devolve o motivo quando nao entrou,
 * ou null quando entrou. So leitura; nunca le o telefone.
 */
export async function motivoAvisoMotoboySemEnvio(
  ex: Executor, lojaId: string, motoboyId: string, pedidoIds: string[],
): Promise<'sem_numero' | 'sem_telefone' | null> {
  const r = await consultarUm<{ enviado: boolean; tem_numero: boolean }>(
    ex,
    sql`select exists (select 1 from public.envios e
                        where e.loja_id = ${lojaId} and e.motoboy_id = ${motoboyId}
                          and e.template_chave = 'corrida.motoboy' and e.pedido_id = any(${pedidoIds}::uuid[])) as enviado,
               (exists (select 1 from public.numeros_whatsapp n where n.loja_id = ${lojaId} and n.status = 'conectado')
                or exists (select 1 from public.pedidos p where p.loja_id = ${lojaId} and p.id = any(${pedidoIds}::uuid[])
                              and p.numero_whatsapp_id is not null)) as tem_numero`,
  )
  if (!r || r.enviado) return null
  return r.tem_numero ? 'sem_telefone' : 'sem_numero'
}

/** Pedidos da corrida que ainda estao na rua (saiu_entrega), com a forma que ja tem. */
export function pedidosNaRuaDaCorrida(ex: Executor, lojas: string[], corridaId: string) {
  return consultar<{ id: string; loja_id: string; codigo: string }>(
    ex,
    sql`select id, loja_id, codigo from public.pedidos
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId} and status = 'saiu_entrega'
         order by ordem_parada, id`,
  )
}

/** Concluir a corrida entrega os pedidos dela que ainda estao na rua (saiu_entrega -> entregue). */
export function marcarPedidosEntregues(ex: Executor, lojas: string[], corridaId: string) {
  return consultar<{ id: string; status: StatusPedidoLinha; loja_id: string }>(
    ex,
    sql`update public.pedidos set status = 'entregue', entregue_em = now()
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId} and status = 'saiu_entrega'
     returning id, status, loja_id`,
  )
}

/** Pedidos da corrida que ainda estao na cozinha (novo ou em preparo): nao podem sair. */
export function pedidosDaCorridaNaCozinha(ex: Executor, lojas: string[], corridaId: string) {
  return consultar<{ codigo: string }>(
    ex,
    sql`select codigo from public.pedidos
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId} and status in ('novo', 'em_preparo')
         order by ordem_parada, id`,
  )
}

/**
 * A forma de pagamento é obrigatória na entrega (mesma regra do módulo pedidos). Grava a forma
 * escolhida no toque, ou o fiado, e devolve se o pedido ficou com forma, fiado ou pagamento.
 */
export async function registrarFormaNaEntrega(
  ex: Executor, lojaId: string, pedidoId: string, forma: FormaPagamentoOuFiado | undefined,
): Promise<boolean> {
  const fiado = forma === 'fiado'
  const real = forma && !fiado ? forma : null
  const r = await consultarUm<{ ok: boolean }>(
    ex,
    sql`update public.pedidos p
           set forma_pagamento = coalesce(${real}::text, p.forma_pagamento),
               troco_para_centavos = case when ${real}::text is not null and ${real}::text <> 'dinheiro' then null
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

/** Troca o status de UM pedido pronto (saida avulsa ou retirada). Guarda de origem na propria query. */
export function moverPedidoPronto(
  ex: Executor, lojaId: string, pedidoId: string, para: 'saiu_entrega' | 'entregue', porAplicativo = false,
) {
  return consultarUm<{ status: StatusPedidoLinha }>(
    ex,
    sql`update public.pedidos
           set status = ${para}::status_pedido,
               entrega_por_aplicativo = ${porAplicativo},
               motoboy_id = case when ${porAplicativo} then null else motoboy_id end,
               motoboy_nome = case when ${porAplicativo} then null else motoboy_nome end,
               entregue_em = case when ${para}::status_pedido = 'entregue' then now() else entregue_em end
         where id = ${pedidoId} and loja_id = ${lojaId} and status = 'pronto'
     returning status`,
  )
}

/** Lojas dos pedidos da corrida (para checar se o motoboy atende em todas). */
export async function lojasDaCorrida(ex: Executor, lojas: string[], corridaId: string): Promise<string[]> {
  const r = await consultar<{ loja_id: string }>(
    ex,
    sql`select distinct loja_id from public.pedidos
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId}`,
  )
  return r.map((x) => x.loja_id)
}

/** O motoboy (linha de qualquer loja do escopo), com a loja dele. Para resolver quem e antes de mapear. */
export function buscarMotoboyNoEscopo(ex: Executor, lojas: string[], id: string) {
  return consultarUm<{ id: string; nome: string; ativo: boolean; loja_id: string }>(
    ex,
    sql`select m.id, coalesce(p.nome, m.nome) as nome, m.ativo, m.loja_id
          from public.motoboys m left join public.pessoas p on p.id = m.pessoa_id
         where m.id = ${id} and m.loja_id = any(${lojas}::uuid[])`,
  )
}

export async function idsDaCorrida(ex: Executor, lojas: string[], corridaId: string): Promise<string[]> {
  const r = await consultar<{ id: string }>(
    ex,
    sql`select id from public.pedidos
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId} order by ordem_parada, id`,
  )
  return r.map((x) => x.id)
}

export async function proximaOrdem(ex: Executor, lojas: string[], corridaId: string): Promise<number> {
  const r = await consultarUm<{ n: number }>(
    ex,
    sql`select coalesce(max(ordem_parada), 0)::int as n from public.pedidos
         where loja_id = any(${lojas}::uuid[]) and corrida_id = ${corridaId}`,
  )
  return (r?.n ?? 0) + 1
}

// ------------------------------------------------------------------------------- corridas

export interface CorridaLinha {
  id: string
  loja_id: string
  status: 'montando' | 'despachada' | 'concluida'
  sugerida: boolean
  motoboy_id: string | null
  motoboy_nome: string | null
  despachada_em: string | null
  concluida_em: string | null
  criado_em: string
}

const COLUNAS_CORRIDA = sql`
  c.id, c.loja_id, c.status, c.sugerida, c.motoboy_id, coalesce(pe.nome, m.nome) as motoboy_nome,
  ${TS('c.despachada_em')} as despachada_em, ${TS('c.concluida_em')} as concluida_em,
  ${TS('c.criado_em')} as criado_em`

const JUNTA_MOTOBOY = sql`left join public.motoboys m on m.id = c.motoboy_id
          left join public.pessoas pe on pe.id = m.pessoa_id`

export async function criarCorrida(ex: Executor, lojaId: string, motoboyId: string | null): Promise<string> {
  const r = await consultarUm<{ id: string }>(
    ex,
    sql`insert into public.corridas (loja_id, motoboy_id) values (${lojaId}, ${motoboyId}) returning id`,
  )
  return r!.id
}

export interface CorridaTravada {
  id: string
  /** Loja ancora da corrida (onde ela nasceu e onde fica o motoboy dela). */
  loja_id: string
  status: CorridaLinha['status']
  motoboy_id: string | null
  despachada_em: string | null
}

/** Trava a corrida (serializa composicao, despacho e conclusao). So as ancoradas nas lojas do escopo. */
export function travarCorrida(ex: Executor, lojas: string[], id: string) {
  return consultarUm<CorridaTravada>(
    ex,
    sql`select id, loja_id, status, motoboy_id, ${TS('despachada_em')} as despachada_em
          from public.corridas where id = ${id} and loja_id = any(${lojas}::uuid[]) for update`,
  )
}

export async function definirMotoboyCorrida(ex: Executor, lojaId: string, id: string, motoboyId: string) {
  await consultar(
    ex,
    sql`update public.corridas set motoboy_id = ${motoboyId} where id = ${id} and loja_id = ${lojaId}`,
  )
}

export async function marcarDespachada(ex: Executor, lojaId: string, id: string) {
  await consultar(
    ex,
    sql`update public.corridas set status = 'despachada', despachada_em = now()
         where id = ${id} and loja_id = ${lojaId} and status = 'montando'`,
  )
}

export async function marcarConcluida(ex: Executor, lojaId: string, id: string) {
  await consultar(
    ex,
    sql`update public.corridas set status = 'concluida', concluida_em = now()
         where id = ${id} and loja_id = ${lojaId} and status <> 'concluida'`,
  )
}

export function buscarCorrida(ex: Executor, lojas: string[], id: string) {
  return consultarUm<CorridaLinha>(
    ex,
    sql`select ${COLUNAS_CORRIDA} from public.corridas c ${JUNTA_MOTOBOY}
         where c.id = ${id} and c.loja_id = any(${lojas}::uuid[])`,
  )
}

/** Corridas abertas (montando/despachada) da loja, mais antigas primeiro. */
export function listarCorridasAbertas(ex: Executor, lojas: string[]) {
  return consultar<CorridaLinha>(
    ex,
    sql`select ${COLUNAS_CORRIDA} from public.corridas c ${JUNTA_MOTOBOY}
         where c.loja_id = any(${lojas}::uuid[]) and c.status in ('montando', 'despachada')
         order by c.criado_em, c.id
         limit 200`,
  )
}

// ------------------------------------------------------------------------------- paradas

export interface ParadaLinha {
  loja_id: string
  loja_nome: string
  corrida_id: string | null
  pedido_id: string
  codigo: string
  status: StatusPedidoLinha
  ordem_parada: number | null
  total_centavos: number
  zona_id: string | null
  zona_nome: string | null
  valor_motoboy_centavos: number
  motoboy_id: string | null
  motoboy_nome: string | null
  entrega_por_aplicativo: boolean
  modalidade: 'entrega' | 'retirada'
  taxa_entrega_centavos: number
  forma_pagamento: 'dinheiro' | 'credito' | 'debito' | 'pix' | 'outro' | null
  troco_para_centavos: number | null
  fiado: boolean
  agendado_para: string | null
  sinal_centavos: number
  /** Existe pagamento online (Pix) confirmado para o pedido. */
  pago_online: boolean
  situacao_pagamento: SituacaoPagamento
  falta_receber_centavos: number
  troco_centavos: number | null
  dinheiro_com_motoboy_centavos: number
  troco_insuficiente: boolean
  origem: 'whatsapp' | 'ifood' | 'manual' | 'outro'
  cliente_nome: string | null
  endereco_resumo: string | null
  bairro: string | null
  lat: number | null
  lng: number | null
  criado_em: string
}

const COLUNAS_PARADA = sql`
  p.loja_id, lj.nome as loja_nome, p.corrida_id, p.id as pedido_id, p.codigo, p.status, p.ordem_parada, p.total_centavos,
  p.zona_id, z.nome as zona_nome,
  coalesce(p.valor_motoboy_centavos, z.valor_motoboy_centavos, 0)::int as valor_motoboy_centavos,
  p.motoboy_id, p.motoboy_nome, p.entrega_por_aplicativo, p.modalidade,
  p.taxa_entrega_centavos, p.forma_pagamento, p.troco_para_centavos, (p.fiado_em is not null) as fiado, p.sinal_centavos,
  exists (select 1 from public.pagamentos pgt where pgt.pedido_id = p.id and pgt.loja_id = p.loja_id and pgt.status = 'pago') as pago_online,
  dn.situacao_pagamento, dn.falta_receber_centavos, dn.troco_centavos, dn.dinheiro_com_motoboy_centavos, dn.troco_insuficiente,
  ${TS('p.agendado_para')} as agendado_para, p.origem, cl.nome as cliente_nome,
  nullif(concat_ws(', ', e.logradouro, e.numero), '') as endereco_resumo, e.bairro,
  e.lat::float8 as lat, e.lng::float8 as lng, ${TS('p.criado_em')} as criado_em`

const JUNTAS_PARADA = sql`
  cross join lateral public.dinheiro_do_pedido(p) dn
  join public.lojas lj on lj.id = p.loja_id
  left join public.zonas_entrega z on z.id = p.zona_id and z.loja_id = p.loja_id
  left join public.enderecos e on e.id = p.endereco_id and e.loja_id = p.loja_id
  left join public.clientes cl on cl.id = p.cliente_id and cl.loja_id = p.loja_id`

/** Paradas de varias corridas numa query (sem N+1), ja ordenadas por parada. */
export function paradasDasCorridas(ex: Executor, lojas: string[], corridaIds: string[]) {
  return consultar<ParadaLinha>(
    ex,
    sql`select ${COLUNAS_PARADA} from public.pedidos p ${JUNTAS_PARADA}
         where p.loja_id = any(${lojas}::uuid[]) and p.corrida_id = any(${corridaIds}::uuid[])
         order by p.corrida_id, p.ordem_parada, p.id`,
  )
}

/** Uma parada (pedido) da loja, com zona e endereco: base para checar fora da area antes de sair. */
export function paradaDoPedido(ex: Executor, lojaId: string, pedidoId: string) {
  return consultarUm<ParadaLinha>(
    ex,
    sql`select ${COLUNAS_PARADA} from public.pedidos p ${JUNTAS_PARADA}
         where p.loja_id = ${lojaId} and p.id = ${pedidoId}`,
  )
}

export const LIMITE_PRONTOS = 200

/** Pedidos de entrega PRONTOS (cozinha terminou) que ainda nao estao numa corrida. Com ou sem motoboy. */
export function pedidosProntos(ex: Executor, lojas: string[]) {
  return consultar<ParadaLinha>(
    ex,
    sql`select ${COLUNAS_PARADA} from public.pedidos p ${JUNTAS_PARADA}
         where p.loja_id = any(${lojas}::uuid[]) and p.modalidade = 'entrega'
           and p.status = 'pronto' and p.corrida_id is null
         order by p.criado_em, p.id
         limit ${LIMITE_PRONTOS}`,
  )
}

/** Retiradas prontas, esperando o cliente buscar. */
export function retiradasProntas(ex: Executor, lojas: string[]) {
  return consultar<ParadaLinha>(
    ex,
    sql`select ${COLUNAS_PARADA} from public.pedidos p ${JUNTAS_PARADA}
         where p.loja_id = any(${lojas}::uuid[]) and p.modalidade = 'retirada' and p.status = 'pronto'
         order by p.criado_em, p.id
         limit ${LIMITE_PRONTOS}`,
  )
}

/** Entregas avulsas que já saíram (sem corrida): o dono vê quem está na rua, com troco e pagamento. */
export function pedidosNaRua(ex: Executor, lojas: string[]) {
  return consultar<ParadaLinha>(
    ex,
    sql`select ${COLUNAS_PARADA} from public.pedidos p ${JUNTAS_PARADA}
         where p.loja_id = any(${lojas}::uuid[]) and p.modalidade = 'entrega'
           and p.status = 'saiu_entrega' and p.corrida_id is null
         order by p.atualizado_em, p.id
         limit ${LIMITE_PRONTOS}`,
  )
}

export interface CargaLinha {
  id: string
  nome: string
  veiculo: 'moto' | 'bicicleta' | 'carro' | 'a_pe'
  corridas_abertas: number
  pedidos_em_aberto: number
  corridas_abertas_outras_lojas: number
  pedidos_em_aberto_outras_lojas: number
  ocupado_em_lojas: string[]
  lojas_atendidas: string[]
  lojas_atendidas_ids: string[]
}

/**
 * Motoboys ativos com a carga atual (agregado, uma query). O motoboy da conta atende varias lojas:
 * a carga nas OUTRAS lojas (mesmo `motoboy_conta_id`) vem separada, para o despacho mostrar que ele
 * ja esta ocupado la. Os nomes das outras lojas so saem para as lojas em `lojasVisiveis` (quem tem
 * acesso a uma loja so nao ve o nome da outra); as contagens nao identificam loja.
 */
export function motoboysComCarga(ex: Executor, lojaId: string, lojasVisiveis: string[], lojasEscopo: string[] = [lojaId]) {
  return consultar<CargaLinha>(
    ex,
    sql`select m.id, coalesce(pe.nome, m.nome) as nome, m.veiculo,
               (select count(*)::int from public.corridas c
                 where c.loja_id = m.loja_id and c.motoboy_id = m.id
                   and c.status in ('montando', 'despachada')) as corridas_abertas,
               (select count(*)::int from public.pedidos p
                 where p.loja_id = m.loja_id and p.motoboy_id = m.id
                   and p.status in ('novo', 'em_preparo', 'pronto', 'saiu_entrega')) as pedidos_em_aberto,
               coalesce(o.corridas, 0)::int as corridas_abertas_outras_lojas,
               coalesce(o.pedidos, 0)::int as pedidos_em_aberto_outras_lojas,
               coalesce(o.lojas, '{}'::text[]) as ocupado_em_lojas,
               (select coalesce(array_agg(l2.nome order by l2.nome), '{}'::text[])
                  from public.motoboys x2 join public.lojas l2 on l2.id = x2.loja_id
                 where x2.ativo and l2.id = any(${lojasVisiveis}::uuid[])
                   and (x2.id = m.id or (m.motoboy_conta_id is not null and x2.motoboy_conta_id = m.motoboy_conta_id))
               ) as lojas_atendidas,
               (select coalesce(array_agg(x3.loja_id order by x3.loja_id), '{}'::uuid[])
                  from public.motoboys x3
                 where x3.ativo and x3.loja_id = any(${lojasVisiveis}::uuid[])
                   and (x3.id = m.id or (m.motoboy_conta_id is not null and x3.motoboy_conta_id = m.motoboy_conta_id))
               ) as lojas_atendidas_ids
          from (select distinct on (coalesce(m0.motoboy_conta_id, m0.id)) m0.*
                  from public.motoboys m0
                 where m0.loja_id = any(${lojasEscopo}::uuid[]) and m0.ativo
                 order by coalesce(m0.motoboy_conta_id, m0.id), (m0.loja_id = ${lojaId}) desc, m0.id) m
          left join public.pessoas pe on pe.id = m.pessoa_id
          left join lateral (
            select sum((select count(*) from public.corridas c
                         where c.loja_id = x.loja_id and c.motoboy_id = x.id
                           and c.status in ('montando', 'despachada'))) as corridas,
                   sum((select count(*) from public.pedidos p
                         where p.loja_id = x.loja_id and p.motoboy_id = x.id
                           and p.status in ('novo', 'em_preparo', 'pronto', 'saiu_entrega'))) as pedidos,
                   array_agg(l.nome order by l.nome) filter (
                     where l.id = any(${lojasVisiveis}::uuid[])
                       and (exists (select 1 from public.corridas c
                                     where c.loja_id = x.loja_id and c.motoboy_id = x.id
                                       and c.status in ('montando', 'despachada'))
                            or exists (select 1 from public.pedidos p
                                        where p.loja_id = x.loja_id and p.motoboy_id = x.id
                                          and p.status in ('novo', 'em_preparo', 'pronto', 'saiu_entrega')))
                   ) as lojas
              from public.motoboys x
              join public.lojas l on l.id = x.loja_id
             where x.motoboy_conta_id = m.motoboy_conta_id and x.id <> m.id
          ) o on true
         order by nome, m.id`,
  )
}

// ------------------------------------------------------------------------------- auditoria

/** Auditoria sem PII (tabela eventos). `detalhes` so com ids e user_id. */
export async function registrarEvento(
  ex: Executor,
  e: {
    lojaId: string
    tipo: string
    entidade: 'pedido' | 'corrida'
    entidadeId: string
    detalhes: Record<string, unknown>
  },
) {
  await consultar(
    ex,
    sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
        values (${e.lojaId}, ${e.tipo}, ${e.entidade}, ${e.entidadeId}, 'loja', ${JSON.stringify(e.detalhes)}::jsonb)`,
  )
}

// ------------------------------------------------------------------------------- entrega fora da area

/**
 * Define a taxa e o valor do motoboy de UM pedido de entrega que ainda nao saiu. O total acompanha
 * (subtotal mais a taxa). Devolve nulo se o pedido ja saiu, ja foi entregue ou nao e entrega.
 */
export function ajustarEntrega(
  ex: Executor, lojaId: string, pedidoId: string, taxa: number, valorMotoboy: number,
) {
  return consultarUm<{ status: StatusPedidoLinha; total_centavos: number }>(
    ex,
    sql`update public.pedidos
           set taxa_entrega_centavos = ${taxa}, total_centavos = subtotal_centavos + ${taxa},
               valor_motoboy_centavos = ${valorMotoboy}
         where id = ${pedidoId} and loja_id = ${lojaId} and modalidade = 'entrega'
           and status in ('novo', 'em_preparo', 'pronto')
     returning status, total_centavos`,
  )
}
