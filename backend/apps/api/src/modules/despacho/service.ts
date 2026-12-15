// Regras do despacho basico (manual). Sem Fastify aqui: recebe pool e dados ja validados na borda.
// Erros de dominio via shared/http_errors. Nenhum dado pessoal vai a log, evento ou auditoria.
// O `status` do pedido so muda aqui na saida: pronto -> saiu_entrega (despachar a corrida ou sair
// avulso, sempre com motoboy) e pronto -> entregue (retirada: cliente retirou). O resto e do modulo pedidos.
import { comTransacao, notificar, type Executor, type Pool } from '@whaviso/shared/db'
import type { StatusPedido } from '@whaviso/shared/contracts'
import { conflito, naoEncontrado, regraNegocio } from '../../shared/http_errors'
import { pedidoForaDaArea, zonasAtivasDaLoja, type ZonaAtiva } from '../../shared/area_entrega'
import * as repo from './repo'
import type {
  CorridaDto, DespachoPainelDto, MotoboyCargaDto, MotoboySeletorListaDto, ParadaDto, PedidoDespachoDto,
  PedidoProntoDto,
} from './schemas'

export interface Ator {
  lojaId: string
  userId: string
  /** Lojas que o usuario enxerga (escopo). So estas tem o nome mostrado em "ocupado em outra loja". */
  lojasVisiveis?: string[]
}

/** Atribuicao individual vale ate a saida; entregue/problema/rascunho nao entram no despacho. */
const ATRIBUIVEIS: ReadonlySet<string> = new Set(['novo', 'em_preparo', 'pronto', 'saiu_entrega'])
/** Compor corrida: so pedido que ainda nao saiu. */
const COMPONIVEIS: ReadonlySet<string> = new Set(['novo', 'em_preparo', 'pronto'])

/** Evento de realtime: so referencia (ids + status), sem PII. Dentro da transacao (sai no COMMIT). */
const emitir = (ex: Executor, lojaId: string, pedidoId: string, status: string) =>
  notificar(ex, {
    tipo: 'pedido.atualizado',
    loja_id: lojaId,
    payload: { pedido_id: pedidoId, loja_id: lojaId, status: status as StatusPedido },
  })

const evento = (
  ex: Executor, a: Ator, tipo: string, entidade: 'pedido' | 'corrida', entidadeId: string,
  detalhes: Record<string, unknown> = {},
) => repo.registrarEvento(ex, { lojaId: a.lojaId, tipo, entidade, entidadeId, detalhes: { user_id: a.userId, ...detalhes } })

/** Motoboy ativo da loja. De outra loja ou inexistente: 404 (nao confirma existencia). */
async function motoboyAtivo(ex: Executor, lojaId: string, id: string) {
  const m = await repo.buscarMotoboy(ex, lojaId, id)
  if (!m) throw naoEncontrado('Motoboy não encontrado')
  if (!m.ativo) throw regraNegocio('motoboy_inativo', 'Motoboy inativo não pode receber entregas')
  return { id: m.id, nome: m.nome }
}

function foraDaArea(zonas: readonly ZonaAtiva[], p: repo.ParadaLinha): boolean {
  return pedidoForaDaArea(zonas, { modalidade: p.modalidade, zona_id: p.zona_id, bairro: p.bairro })
}

/**
 * Entrega fora da area e sem taxa: o dono escolhe antes de sair (cobrar a taxa ou confirmar).
 * Com taxa maior que zero, o dono ja decidiu e a saida segue sem pergunta.
 */
function exigirConfirmacaoForaDaArea(zonas: readonly ZonaAtiva[], paradas: readonly repo.ParadaLinha[], confirmou: boolean) {
  if (confirmou) return
  const sem = paradas.filter((p) => foraDaArea(zonas, p) && p.taxa_entrega_centavos === 0)
  if (sem.length === 0) return
  throw regraNegocio(
    'fora_da_area_sem_taxa',
    `Fora da area de entrega e sem taxa: ${sem.map((p) => p.codigo).join(', ')}. Defina a taxa no pedido ou confirme a saida.`,
  )
}

const camposPagamento = (p: repo.ParadaLinha) => ({
  taxa_entrega_centavos: p.taxa_entrega_centavos,
  forma_pagamento: p.forma_pagamento,
  troco_para_centavos: p.troco_para_centavos,
  fiado: p.fiado,
  origem: p.origem,
  cliente_nome: p.cliente_nome,
})

function paraParada(p: repo.ParadaLinha, zonas: readonly ZonaAtiva[]): ParadaDto {
  return {
    pedido_id: p.pedido_id,
    codigo: p.codigo,
    status: p.status as StatusPedido,
    ordem_parada: p.ordem_parada,
    total_centavos: p.total_centavos,
    zona_id: p.zona_id,
    zona_nome: p.zona_nome,
    valor_motoboy_centavos: p.valor_motoboy_centavos,
    fora_da_area: foraDaArea(zonas, p),
    ...camposPagamento(p),
    endereco: { resumo: p.endereco_resumo, bairro: p.bairro, lat: p.lat, lng: p.lng },
  }
}

function paraCorrida(c: repo.CorridaLinha, paradas: repo.ParadaLinha[], zonas: readonly ZonaAtiva[]): CorridaDto {
  return {
    id: c.id,
    status: c.status,
    cancelada: c.status === 'concluida' && c.despachada_em === null,
    sugerida: c.sugerida,
    motoboy_id: c.motoboy_id,
    motoboy_nome: c.motoboy_nome,
    despachada_em: c.despachada_em,
    concluida_em: c.concluida_em,
    criado_em: c.criado_em,
    valor_motoboy_total_centavos: paradas.reduce((s, p) => s + p.valor_motoboy_centavos, 0),
    paradas: paradas.map((p) => paraParada(p, zonas)),
  }
}

export async function obterCorrida(ex: Executor, a: Ator, id: string): Promise<CorridaDto> {
  const c = await repo.buscarCorrida(ex, a.lojaId, id)
  if (!c) throw naoEncontrado('Corrida não encontrada')
  const [paradas, zonas] = await Promise.all([repo.paradasDasCorridas(ex, a.lojaId, [id]), zonasAtivasDaLoja(ex, a.lojaId)])
  return paraCorrida(c, paradas, zonas)
}

// ----------------------------------------------------------------------------- pedido

/** Valida o pedido para atribuicao/troca individual de motoboy (ja travado). */
function exigirAtribuivel(p: repo.PedidoLinha) {
  if (p.status === 'entregue') {
    throw conflito('pedido_entregue', 'Pedido já entregue: ajuste vai por lançamento em motoboys')
  }
  if (p.modalidade !== 'entrega') throw regraNegocio('pedido_nao_entrega', 'Pedido de retirada não tem motoboy')
  if (!ATRIBUIVEIS.has(p.status)) throw regraNegocio('pedido_nao_despachavel', 'Pedido fora de estado despachável')
  if (p.corrida_id) {
    throw conflito('pedido_em_corrida', 'Pedido está numa corrida: troque o motoboy pela corrida')
  }
}

async function mudarMotoboyPedido(
  pool: Pool, a: Ator, pedidoId: string, motoboyId: string | null,
): Promise<PedidoDespachoDto> {
  return comTransacao(pool, async (tx) => {
    const [p] = await repo.travarPedidos(tx, a.lojaId, [pedidoId])
    if (!p) throw naoEncontrado('Pedido não encontrado')
    exigirAtribuivel(p)
    const novo = motoboyId ? await motoboyAtivo(tx, a.lojaId, motoboyId) : null
    if ((p.motoboy_id ?? null) !== (novo?.id ?? null)) {
      const linha = await repo.definirMotoboyPedido(tx, a.lojaId, pedidoId, novo)
      const tipo = novo === null ? 'pedido.motoboy_removido' : p.motoboy_id ? 'pedido.motoboy_trocado' : 'pedido.motoboy_atribuido'
      await evento(tx, a, tipo, 'pedido', pedidoId, { de: p.motoboy_id, para: novo?.id ?? null })
      await emitir(tx, a.lojaId, pedidoId, linha!.status)
    }
    return { pedido_id: pedidoId, motoboy_id: novo?.id ?? null, motoboy_nome: novo?.nome ?? null, corrida_id: null }
  })
}

export const atribuirMotoboyPedido = (pool: Pool, a: Ator, pedidoId: string, motoboyId: string) =>
  mudarMotoboyPedido(pool, a, pedidoId, motoboyId)

export const removerMotoboyPedido = (pool: Pool, a: Ator, pedidoId: string) =>
  mudarMotoboyPedido(pool, a, pedidoId, null)

/**
 * Saida avulsa: pedido PRONTO, de entrega, fora de corrida e com motoboy atribuido vai a
 * `saiu_entrega`. Sem motoboy o pedido nao sai (422): e a regra do despacho.
 */
export async function sairPedido(
  pool: Pool, a: Ator, pedidoId: string, confirmouForaDaArea = false, porAplicativo = false,
): Promise<PedidoDespachoDto> {
  return comTransacao(pool, async (tx) => {
    const [p] = await repo.travarPedidos(tx, a.lojaId, [pedidoId])
    if (!p) throw naoEncontrado('Pedido não encontrado')
    if (p.modalidade !== 'entrega') throw regraNegocio('pedido_nao_entrega', 'Pedido de retirada não sai com motoboy')
    if (p.status !== 'pronto') throw conflito('pedido_nao_pronto', 'Só pedido pronto pode sair para entrega')
    if (p.corrida_id) throw conflito('pedido_em_corrida', 'Pedido está numa corrida: despache a corrida')
    if (!porAplicativo && !p.motoboy_id) {
      throw regraNegocio('motoboy_obrigatorio', 'Escolha o motoboy ou marque a entrega por aplicativo antes de sair')
    }
    const m = porAplicativo || !p.motoboy_id ? null : await motoboyAtivo(tx, a.lojaId, p.motoboy_id)
    const parada = await repo.paradaDoPedido(tx, a.lojaId, pedidoId)
    if (parada) exigirConfirmacaoForaDaArea(await zonasAtivasDaLoja(tx, a.lojaId), [parada], confirmouForaDaArea)
    const linha = await repo.moverPedidoPronto(tx, a.lojaId, pedidoId, 'saiu_entrega', porAplicativo)
    if (!linha) throw conflito('status_alterado', 'O pedido mudou de status, atualize a tela')
    await evento(tx, a, 'pedido.saiu_entrega', 'pedido', pedidoId, { motoboy_id: m?.id ?? null, por_aplicativo: porAplicativo })
    await emitir(tx, a.lojaId, pedidoId, linha.status)
    return { pedido_id: pedidoId, motoboy_id: m?.id ?? null, motoboy_nome: m?.nome ?? null, corrida_id: null }
  })
}

/** Retirada pronta: o cliente buscou. Leva a `entregue`. */
export async function marcarRetirado(pool: Pool, a: Ator, pedidoId: string): Promise<PedidoDespachoDto> {
  return comTransacao(pool, async (tx) => {
    const [p] = await repo.travarPedidos(tx, a.lojaId, [pedidoId])
    if (!p) throw naoEncontrado('Pedido não encontrado')
    if (p.modalidade !== 'retirada') throw regraNegocio('pedido_nao_retirada', 'Pedido de entrega sai com motoboy')
    if (p.status !== 'pronto') throw conflito('pedido_nao_pronto', 'Só pedido pronto pode ser retirado')
    const linha = await repo.moverPedidoPronto(tx, a.lojaId, pedidoId, 'entregue')
    if (!linha) throw conflito('status_alterado', 'O pedido mudou de status, atualize a tela')
    await evento(tx, a, 'pedido.retirado', 'pedido', pedidoId)
    await emitir(tx, a.lojaId, pedidoId, linha.status)
    return { pedido_id: pedidoId, motoboy_id: null, motoboy_nome: null, corrida_id: null }
  })
}

// ----------------------------------------------------------------------------- corrida

/** Trava a corrida e exige que ainda esteja em `montando` (composicao so nesse estado). */
async function corridaEmMontagem(tx: Executor, a: Ator, id: string) {
  const c = await repo.travarCorrida(tx, a.lojaId, id)
  if (!c) throw naoEncontrado('Corrida não encontrada')
  if (c.status !== 'montando') throw conflito('corrida_imutavel', 'Corrida já despachada: composição travada')
  return c
}

/** Adiciona pedidos (ja com a corrida travada). Ordem de entrada = ordem de parada. */
async function adicionarTx(tx: Executor, a: Ator, corridaId: string, motoboyId: string | null, ids: string[]) {
  const unicos = [...new Set(ids)]
  const pedidos = await repo.travarPedidos(tx, a.lojaId, unicos)
  if (pedidos.length !== unicos.length) throw naoEncontrado('Pedido não encontrado')
  for (const p of pedidos) {
    if (p.modalidade !== 'entrega') throw regraNegocio('pedido_nao_entrega', 'Pedido de retirada não entra em corrida')
    if (!COMPONIVEIS.has(p.status)) throw regraNegocio('pedido_nao_despachavel', 'Pedido fora de estado despachável')
    if (p.corrida_id) throw conflito('pedido_em_corrida', 'Pedido já está numa corrida')
  }
  const motoboy = motoboyId ? await motoboyAtivo(tx, a.lojaId, motoboyId) : null
  let ordem = await repo.proximaOrdem(tx, a.lojaId, corridaId)
  for (const id of unicos) {
    const linha = await repo.entrarNaCorrida(tx, a.lojaId, id, corridaId, ordem++, motoboy)
    // Guarda de concorrencia: o UPDATE so pega pedido ainda sem corrida.
    if (!linha) throw conflito('pedido_em_corrida', 'Pedido já está numa corrida')
    await emitir(tx, a.lojaId, id, linha.status)
  }
  await evento(tx, a, 'corrida.pedidos_adicionados', 'corrida', corridaId, { pedidos: unicos.length })
}

export async function criarCorrida(
  pool: Pool, a: Ator, e: { motoboy_id?: string | undefined; pedido_ids?: string[] | undefined },
): Promise<CorridaDto> {
  const id = await comTransacao(pool, async (tx) => {
    const motoboy = e.motoboy_id ? await motoboyAtivo(tx, a.lojaId, e.motoboy_id) : null
    const novo = await repo.criarCorrida(tx, a.lojaId, motoboy?.id ?? null)
    await evento(tx, a, 'corrida.criada', 'corrida', novo, { motoboy_id: motoboy?.id ?? null })
    if (e.pedido_ids?.length) await adicionarTx(tx, a, novo, motoboy?.id ?? null, e.pedido_ids)
    return novo
  })
  return obterCorrida(pool, a, id)
}

export async function adicionarPedidos(pool: Pool, a: Ator, corridaId: string, ids: string[]): Promise<CorridaDto> {
  await comTransacao(pool, async (tx) => {
    const c = await corridaEmMontagem(tx, a, corridaId)
    await adicionarTx(tx, a, corridaId, c.motoboy_id, ids)
  })
  return obterCorrida(pool, a, corridaId)
}

export async function removerPedido(pool: Pool, a: Ator, corridaId: string, pedidoId: string): Promise<CorridaDto> {
  await comTransacao(pool, async (tx) => {
    const c = await corridaEmMontagem(tx, a, corridaId)
    const soltos = await repo.liberarPedidos(tx, a.lojaId, corridaId, c.motoboy_id, pedidoId)
    if (soltos.length === 0) throw naoEncontrado('Pedido não está nesta corrida')
    await repo.renumerarParadas(tx, a.lojaId, corridaId)
    await evento(tx, a, 'corrida.pedido_removido', 'corrida', corridaId)
    await emitir(tx, a.lojaId, pedidoId, soltos[0]!.status)
  })
  return obterCorrida(pool, a, corridaId)
}

export async function reordenar(pool: Pool, a: Ator, corridaId: string, ids: string[]): Promise<CorridaDto> {
  await comTransacao(pool, async (tx) => {
    await corridaEmMontagem(tx, a, corridaId)
    const atuais = await repo.idsDaCorrida(tx, a.lojaId, corridaId)
    const pedida = new Set(ids)
    const completa =
      pedida.size === ids.length && ids.length === atuais.length && atuais.every((x) => pedida.has(x))
    if (!completa) {
      throw regraNegocio('ordem_invalida', 'Informe exatamente os pedidos da corrida, sem repetir')
    }
    await repo.gravarOrdem(tx, a.lojaId, corridaId, ids)
    await evento(tx, a, 'corrida.reordenada', 'corrida', corridaId)
  })
  return obterCorrida(pool, a, corridaId)
}

/** Motoboy da corrida: propaga a todos os pedidos dela. Vale em `montando` e `despachada`. */
export async function atribuirMotoboyCorrida(
  pool: Pool, a: Ator, corridaId: string, motoboyId: string,
): Promise<CorridaDto> {
  await comTransacao(pool, async (tx) => {
    const c = await repo.travarCorrida(tx, a.lojaId, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'concluida') throw conflito('corrida_encerrada', 'Corrida já encerrada')
    const m = await motoboyAtivo(tx, a.lojaId, motoboyId)
    if (c.motoboy_id === m.id) return
    await repo.definirMotoboyCorrida(tx, a.lojaId, corridaId, m.id)
    const afetados = await repo.propagarMotoboy(tx, a.lojaId, corridaId, m)
    await evento(tx, a, c.motoboy_id ? 'corrida.motoboy_trocado' : 'corrida.motoboy_atribuido', 'corrida', corridaId, {
      de: c.motoboy_id, para: m.id,
    })
    for (const p of afetados) await emitir(tx, a.lojaId, p.id, p.status)
  })
  return obterCorrida(pool, a, corridaId)
}

/** Despachar: exige motoboy e >= 1 pedido; idempotente (ja despachada devolve como esta). */
export async function despachar(
  pool: Pool, a: Ator, corridaId: string, confirmouForaDaArea = false,
): Promise<CorridaDto> {
  await comTransacao(pool, async (tx) => {
    const c = await repo.travarCorrida(tx, a.lojaId, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'despachada') return
    if (c.status === 'concluida') throw conflito('corrida_encerrada', 'Corrida já encerrada')
    if (!c.motoboy_id) throw regraNegocio('corrida_sem_motoboy', 'Atribua um motoboy antes de despachar')
    const ids = await repo.idsDaCorrida(tx, a.lojaId, corridaId)
    if (ids.length === 0) throw regraNegocio('corrida_vazia', 'Adicione ao menos um pedido antes de despachar')
    const naCozinha = await repo.pedidosDaCorridaNaCozinha(tx, a.lojaId, corridaId)
    if (naCozinha.length > 0) {
      throw regraNegocio(
        'pedido_nao_pronto',
        `Ainda na cozinha, nao pode sair: ${naCozinha.map((p) => p.codigo).join(', ')}. Espere ficar pronto ou tire da corrida.`,
      )
    }
    const paradas = await repo.paradasDasCorridas(tx, a.lojaId, [corridaId])
    exigirConfirmacaoForaDaArea(await zonasAtivasDaLoja(tx, a.lojaId), paradas, confirmouForaDaArea)
    const m = await motoboyAtivo(tx, a.lojaId, c.motoboy_id)
    const afetados = await repo.propagarMotoboy(tx, a.lojaId, corridaId, m)
    await repo.marcarDespachada(tx, a.lojaId, corridaId)
    // G2 do despacho: ao sair a corrida, os pedidos preparados vao a `saiu_entrega` pela maquina de
    // estados do pedido (origem unica permitida: `em_preparo`). Idempotente e sem mover novo/entregue.
    const saiuEntrega = await repo.marcarPedidosSaiuEntrega(tx, a.lojaId, corridaId)
    await evento(tx, a, 'corrida.despachada', 'corrida', corridaId, {
      pedidos: ids.length, saiu_entrega: saiuEntrega.length,
    })
    // Realtime: motoboy propagado + status que mudou para saiu_entrega (dedup por pedido).
    const estados = new Map<string, string>()
    for (const p of afetados) estados.set(p.id, p.status)
    for (const p of saiuEntrega) estados.set(p.id, p.status)
    for (const [id, status] of estados) await emitir(tx, a.lojaId, id, status)
  })
  return obterCorrida(pool, a, corridaId)
}

/** Concluir: so corrida despachada; idempotente. Entrega os pedidos que estavam na rua. Corrida em `montando` ainda nao saiu (409). */
export async function concluir(pool: Pool, a: Ator, corridaId: string): Promise<CorridaDto> {
  await comTransacao(pool, async (tx) => {
    const c = await repo.travarCorrida(tx, a.lojaId, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'concluida') return
    if (c.status === 'montando') throw conflito('corrida_nao_despachada', 'Corrida ainda não foi despachada')
    await repo.marcarConcluida(tx, a.lojaId, corridaId)
    // Corrida concluida = o motoboy voltou: os pedidos dela que estavam na rua ficam entregues,
    // senao seguem em "Saiu para entrega" e o motoboy continua contado como ocupado.
    const entregues = await repo.marcarPedidosEntregues(tx, a.lojaId, corridaId)
    await evento(tx, a, 'corrida.concluida', 'corrida', corridaId, { entregues: entregues.length })
    for (const p of entregues) await emitir(tx, a.lojaId, p.id, p.status)
  })
  return obterCorrida(pool, a, corridaId)
}

/**
 * Cancelar: so corrida em `montando`. Libera os pedidos e encerra a corrida (sem DELETE e sem
 * novo valor de enum: fica `concluida` sem `despachada_em`, exposto como `cancelada`). Idempotente.
 */
export async function cancelar(pool: Pool, a: Ator, corridaId: string): Promise<CorridaDto> {
  await comTransacao(pool, async (tx) => {
    const c = await repo.travarCorrida(tx, a.lojaId, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'concluida' && c.despachada_em === null) return
    if (c.status !== 'montando') throw conflito('corrida_ja_despachada', 'Corrida despachada não pode ser cancelada')
    const soltos = await repo.liberarPedidos(tx, a.lojaId, corridaId, c.motoboy_id)
    await repo.marcarConcluida(tx, a.lojaId, corridaId)
    await evento(tx, a, 'corrida.cancelada', 'corrida', corridaId, { pedidos: soltos.length })
    for (const p of soltos) await emitir(tx, a.lojaId, p.id, p.status)
  })
  return obterCorrida(pool, a, corridaId)
}

// ----------------------------------------------------------------------------- painel

function paraPronto(p: repo.ParadaLinha, zonas: readonly ZonaAtiva[]): PedidoProntoDto {
  return {
    pedido_id: p.pedido_id,
    codigo: p.codigo,
    status: p.status as StatusPedido,
    total_centavos: p.total_centavos,
    zona_id: p.zona_id,
    zona_nome: p.zona_nome,
    valor_motoboy_centavos: p.valor_motoboy_centavos,
    fora_da_area: foraDaArea(zonas, p),
    ...camposPagamento(p),
    motoboy_id: p.motoboy_id,
    motoboy_nome: p.motoboy_nome,
    por_aplicativo: p.entrega_por_aplicativo,
    endereco: { resumo: p.endereco_resumo, bairro: p.bairro, lat: p.lat, lng: p.lng },
    criado_em: p.criado_em,
  }
}

/** Seletor leve de motoboys (so id, nome, veiculo, ativo): o front filtra os ativos. */
export async function seletorMotoboys(pool: Pool, a: Ator): Promise<MotoboySeletorListaDto> {
  return { itens: await repo.listarMotoboysSeletor(pool, a.lojaId) }
}

/** Read-model do painel: 4 queries agregadas, sem N+1. */
export async function painel(pool: Pool, a: Ator): Promise<DespachoPainelDto> {
  const [prontos, retiradas, naRua, corridas, motoboys, zonas] = await Promise.all([
    repo.pedidosProntos(pool, a.lojaId),
    repo.retiradasProntas(pool, a.lojaId),
    repo.pedidosNaRua(pool, a.lojaId),
    repo.listarCorridasAbertas(pool, a.lojaId),
    repo.motoboysComCarga(pool, a.lojaId, a.lojasVisiveis ?? [a.lojaId]),
    zonasAtivasDaLoja(pool, a.lojaId),
  ])
  const paradas = corridas.length ? await repo.paradasDasCorridas(pool, a.lojaId, corridas.map((c) => c.id)) : []
  const porCorrida = new Map<string, repo.ParadaLinha[]>()
  for (const p of paradas) {
    const l = porCorrida.get(p.corrida_id!) ?? []
    l.push(p)
    porCorrida.set(p.corrida_id!, l)
  }
  return {
    pedidos_prontos: prontos.map((p) => paraPronto(p, zonas)),
    retiradas_prontas: retiradas.map((p) => paraPronto(p, zonas)),
    pedidos_na_rua: naRua.map((p) => paraPronto(p, zonas)),
    corridas: corridas.map((c) => paraCorrida(c, porCorrida.get(c.id) ?? [], zonas)),
    motoboys: motoboys as MotoboyCargaDto[],
  }
}
