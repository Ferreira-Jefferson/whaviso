// Regras do despacho basico (manual). Sem Fastify aqui: recebe pool e dados ja validados na borda.
// Erros de dominio via shared/http_errors. Nenhum dado pessoal vai a log, evento ou auditoria.
// O `status` do pedido so muda aqui na saida: pronto -> saiu_entrega (despachar a corrida ou sair
// avulso, sempre com motoboy) e pronto -> entregue (retirada: cliente retirou). O resto e do modulo pedidos.
import { comTransacao, notificar, type Executor, type Pool } from '@whaviso/shared/db'
import type { DespachoModo, FormaPagamento, StatusPedido } from '@whaviso/shared/contracts'
import { conflito, naoEncontrado, proibido, regraNegocio } from '../../shared/http_errors'
import { pedidoForaDaArea, zonasAtivasDaLoja, type ZonaAtiva } from '../../shared/area_entrega'
import * as repo from './repo'
import {
  maiorValorMotoboy, preencherRepassePadrao, sugerirForaDaArea, zonasComValorDasLojas, type ZonasComValor,
} from './fora_da_area'
import type {
  CorridaDto, DespachoModoDto, DespachoPainelDto, EntregaAjusteDto, MotoboyCargaDto, MotoboySeletorListaDto,
  ParadaDto, PedidoDespachoDto, PedidoProntoDto,
} from './schemas'

export interface Ator {
  lojaId: string
  userId: string
  /** Lojas que o usuario enxerga (escopo). So estas tem o nome mostrado em "ocupado em outra loja". */
  lojasVisiveis?: string[]
}

/**
 * Ator com o escopo do despacho resolvido: `lojas` sao as lojas que a operacao alcanca. No modo por
 * loja e so a loja ativa; na esteira unica sao todas as lojas da conta que o usuario enxerga.
 * `lojaId` continua sendo a loja ativa (a ancora de uma corrida nova).
 */
export interface AtorEscopo extends Ator {
  modo: DespachoModo
  lojas: string[]
  nomes: Map<string, string>
}

async function comEscopo(ex: Executor, a: Ator): Promise<AtorEscopo> {
  const e = await repo.escopoDoDespacho(ex, a.lojaId, a.lojasVisiveis ?? [a.lojaId])
  const esteira = e.modo === 'esteira_unica' && e.lojas.length > 1
  return {
    ...a,
    modo: e.modo,
    lojas: esteira ? e.lojas.map((l) => l.id) : [a.lojaId],
    nomes: new Map(e.lojas.map((l) => [l.id, l.nome])),
  }
}

/** Mesma operacao, na loja do pedido (na esteira unica o pedido pode ser de outra loja do escopo). */
const naLoja = (a: AtorEscopo, lojaId: string): AtorEscopo => ({ ...a, lojaId })

type Zonas = ReadonlyMap<string, readonly ZonaAtiva[]>

async function zonasDasLojas(ex: Executor, lojas: string[]): Promise<Zonas> {
  const m = new Map<string, readonly ZonaAtiva[]>()
  await Promise.all(lojas.map(async (l) => m.set(l, await zonasAtivasDaLoja(ex, l))))
  return m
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

/**
 * O motoboy na loja `lojaDestino`. Fora do escopo ou inexistente: 404 (nao confirma existencia).
 * Na esteira unica, o motoboy de outra loja vale pela linha da mesma pessoa na loja do pedido; se ela
 * nao atende la, 422 diz qual loja falta.
 */
async function motoboyParaLoja(ex: Executor, a: AtorEscopo, id: string, lojaDestino: string) {
  const o = await repo.buscarMotoboyNoEscopo(ex, a.lojas, id)
  if (!o) throw naoEncontrado('Motoboy não encontrado')
  if (o.loja_id === lojaDestino) {
    if (!o.ativo) throw regraNegocio('motoboy_inativo', 'Motoboy inativo não pode receber entregas')
    return { id: o.id, nome: o.nome }
  }
  const m = await repo.motoboyNaLoja(ex, a.lojas, id, lojaDestino)
  if (!m) {
    throw regraNegocio(
      'motoboy_nao_atende_loja',
      `${o.nome} não atende a loja ${a.nomes.get(lojaDestino) ?? ''}. Marque essa loja no cadastro do motoboy, em Motoboys.`.replace('  ', ' '),
    )
  }
  return m
}

/** Todas as lojas dos pedidos precisam ter uma linha ativa do motoboy (o acerto e por loja). */
async function exigirMotoboyEmTodasAsLojas(ex: Executor, a: AtorEscopo, motoboyId: string, lojas: string[]) {
  const faltam = await repo.lojasSemMotoboy(ex, a.lojas, motoboyId, lojas)
  if (faltam.length > 0) {
    throw regraNegocio(
      'motoboy_nao_atende_loja',
      `Este motoboy não atende a loja ${faltam.join(', ')}. Marque essa loja no cadastro do motoboy, em Motoboys.`,
    )
  }
}

function foraDaArea(zonas: Zonas, p: repo.ParadaLinha): boolean {
  return pedidoForaDaArea(zonas.get(p.loja_id) ?? [], { modalidade: p.modalidade, zona_id: p.zona_id, bairro: p.bairro })
}

/**
 * Entrega fora da area e sem taxa: o dono escolhe antes de sair (cobrar a taxa ou confirmar).
 * Com taxa maior que zero, o dono ja decidiu e a saida segue sem pergunta.
 */
function exigirConfirmacaoForaDaArea(zonas: Zonas, paradas: readonly repo.ParadaLinha[], confirmou: boolean) {
  if (confirmou) return
  const sem = paradas.filter((p) => foraDaArea(zonas, p) && p.taxa_entrega_centavos === 0)
  if (sem.length === 0) return
  throw regraNegocio(
    'fora_da_area_sem_taxa',
    `Fora da area de entrega e sem taxa: ${sem.map((p) => p.codigo).join(', ')}. Defina a taxa no pedido ou confirme a saida.`,
  )
}

/**
 * O dono confirmou a saída fora da área: o pedido sem repasse recebe o maior valor de motoboy da loja.
 * Assim o link do motoboy e o acerto nunca mostram R$ 0,00 por essa entrega (o dono pôde editar antes).
 */
async function repassePadraoForaDaArea(
  ex: Executor, zonas: Zonas, paradas: readonly repo.ParadaLinha[], confirmou: boolean,
) {
  for (const p of paradas) {
    // Com taxa, o dono já decidiu a saída sem perguntar: o repasse vazio também recebe o padrão.
    if (!confirmou && p.taxa_entrega_centavos === 0) continue
    if (!foraDaArea(zonas, p) || p.valor_motoboy_centavos > 0) continue
    const todas = (await zonasComValorDasLojas(ex, [p.loja_id])).get(p.loja_id) ?? []
    await preencherRepassePadrao(ex, p.loja_id, p.pedido_id, maiorValorMotoboy(todas))
  }
}

const camposPagamento = (p: repo.ParadaLinha) => ({
  taxa_entrega_centavos: p.taxa_entrega_centavos,
  forma_pagamento: p.forma_pagamento,
  troco_para_centavos: p.troco_para_centavos,
  fiado: p.fiado,
  pago_online: p.pago_online,
  situacao_pagamento: p.situacao_pagamento,
  falta_receber_centavos: p.falta_receber_centavos,
  troco_centavos: p.troco_centavos,
  dinheiro_com_motoboy_centavos: p.dinheiro_com_motoboy_centavos,
  troco_insuficiente: p.troco_insuficiente,
  origem: p.origem,
  cliente_nome: p.cliente_nome,
})

function paraParada(p: repo.ParadaLinha, zonas: Zonas): ParadaDto {
  return {
    pedido_id: p.pedido_id,
    loja_id: p.loja_id,
    loja_nome: p.loja_nome,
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

function paraCorrida(c: repo.CorridaLinha, todas: repo.ParadaLinha[], zonas: Zonas): CorridaDto {
  // Pedido cancelado sai do cartão: contagem, repasse e dinheiro batem com o link do motoboy (diego-r12-001).
  const paradas = todas.filter((p) => p.status !== 'cancelado')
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
    dinheiro_com_motoboy_centavos: paradas.reduce((s, p) => s + p.dinheiro_com_motoboy_centavos, 0),
    paradas: paradas.map((p) => paraParada(p, zonas)),
  }
}

async function corridaDto(ex: Executor, a: AtorEscopo, id: string): Promise<CorridaDto> {
  const c = await repo.buscarCorrida(ex, a.lojas, id)
  if (!c) throw naoEncontrado('Corrida não encontrada')
  const [paradas, zonas] = await Promise.all([repo.paradasDasCorridas(ex, a.lojas, [id]), zonasDasLojas(ex, a.lojas)])
  return paraCorrida(c, paradas, zonas)
}

export async function obterCorrida(ex: Executor, a: Ator, id: string): Promise<CorridaDto> {
  return corridaDto(ex, await comEscopo(ex, a), id)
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
  pool: Pool, a0: Ator, pedidoId: string, motoboyId: string | null,
): Promise<PedidoDespachoDto> {
  return comTransacao(pool, async (tx) => {
    const e = await comEscopo(tx, a0)
    const [p] = await repo.travarPedidos(tx, e.lojas, [pedidoId])
    if (!p) throw naoEncontrado('Pedido não encontrado')
    const a = naLoja(e, p.loja_id)
    exigirAtribuivel(p)
    const novo = motoboyId ? await motoboyParaLoja(tx, e, motoboyId, p.loja_id) : null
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
  pool: Pool, a0: Ator, pedidoId: string, confirmouForaDaArea = false, porAplicativo = false,
): Promise<PedidoDespachoDto> {
  return comTransacao(pool, async (tx) => {
    const e = await comEscopo(tx, a0)
    const [p] = await repo.travarPedidos(tx, e.lojas, [pedidoId])
    if (!p) throw naoEncontrado('Pedido não encontrado')
    const a = naLoja(e, p.loja_id)
    if (p.modalidade !== 'entrega') throw regraNegocio('pedido_nao_entrega', 'Pedido de retirada não sai com motoboy')
    if (p.status !== 'pronto') throw conflito('pedido_nao_pronto', 'Só pedido pronto pode sair para entrega')
    if (p.corrida_id) throw conflito('pedido_em_corrida', 'Pedido está numa corrida: despache a corrida')
    if (!porAplicativo && !p.motoboy_id) {
      throw regraNegocio('motoboy_obrigatorio', 'Escolha o motoboy ou marque a entrega por aplicativo antes de sair')
    }
    const m = porAplicativo || !p.motoboy_id ? null : await motoboyParaLoja(tx, e, p.motoboy_id, p.loja_id)
    const parada = await repo.paradaDoPedido(tx, a.lojaId, pedidoId)
    if (parada) {
      const zonas = await zonasDasLojas(tx, [a.lojaId])
      exigirConfirmacaoForaDaArea(zonas, [parada], confirmouForaDaArea)
      await repassePadraoForaDaArea(tx, zonas, [parada], confirmouForaDaArea)
    }
    const linha = await repo.moverPedidoPronto(tx, a.lojaId, pedidoId, 'saiu_entrega', porAplicativo)
    if (!linha) throw conflito('status_alterado', 'O pedido mudou de status, atualize a tela')
    await evento(tx, a, 'pedido.saiu_entrega', 'pedido', pedidoId, { motoboy_id: m?.id ?? null, por_aplicativo: porAplicativo })
    await emitir(tx, a.lojaId, pedidoId, linha.status)
    // O aviso ao motoboy nao bloqueia a saida: so diz ao dono quando ele nao foi enfileirado.
    const semEnvio = m ? await repo.motivoAvisoMotoboySemEnvio(tx, a.lojaId, m.id, [pedidoId]) : null
    return {
      pedido_id: pedidoId, motoboy_id: m?.id ?? null, motoboy_nome: m?.nome ?? null, corrida_id: null,
      ...(semEnvio ? { aviso_motoboy_sem_envio: semEnvio } : {}),
    }
  })
}

/** Retirada pronta: o cliente buscou. Leva a `entregue`. */
export async function marcarRetirado(
  pool: Pool, a0: Ator, pedidoId: string, forma?: FormaPagamento | 'fiado',
): Promise<PedidoDespachoDto> {
  return comTransacao(pool, async (tx) => {
    const e = await comEscopo(tx, a0)
    const [p] = await repo.travarPedidos(tx, e.lojas, [pedidoId])
    if (!p) throw naoEncontrado('Pedido não encontrado')
    const a = naLoja(e, p.loja_id)
    if (p.modalidade !== 'retirada') throw regraNegocio('pedido_nao_retirada', 'Pedido de entrega sai com motoboy')
    if (p.status !== 'pronto') throw conflito('pedido_nao_pronto', 'Só pedido pronto pode ser retirado')
    if (!(await repo.registrarFormaNaEntrega(tx, a.lojaId, pedidoId, forma))) {
      throw regraNegocio('forma_pagamento_obrigatoria', `Escolha a forma de pagamento para entregar`)
    }
    const linha = await repo.moverPedidoPronto(tx, a.lojaId, pedidoId, 'entregue')
    if (!linha) throw conflito('status_alterado', 'O pedido mudou de status, atualize a tela')
    await evento(tx, a, 'pedido.retirado', 'pedido', pedidoId)
    await emitir(tx, a.lojaId, pedidoId, linha.status)
    return { pedido_id: pedidoId, motoboy_id: null, motoboy_nome: null, corrida_id: null }
  })
}

/**
 * Entrega fora da area nao tem zona, logo nao tem taxa nem repasse. O dono define os dois aqui:
 * a taxa que o cliente paga (o total acompanha) e o valor que o motoboy recebe por esta entrega.
 * So antes de o pedido sair; depois disso o acerto do motoboy ja conta com o valor.
 */
export async function ajustarEntregaPedido(
  pool: Pool, a0: Ator, pedidoId: string, taxaCentavos: number, valorMotoboyCentavos: number,
): Promise<EntregaAjusteDto> {
  return comTransacao(pool, async (tx) => {
    const e = await comEscopo(tx, a0)
    const [p] = await repo.travarPedidos(tx, e.lojas, [pedidoId])
    if (!p) throw naoEncontrado('Pedido não encontrado')
    const a = naLoja(e, p.loja_id)
    if (p.modalidade !== 'entrega') throw regraNegocio('pedido_nao_entrega', 'Pedido de retirada não tem taxa de entrega')
    if (!COMPONIVEIS.has(p.status)) {
      throw conflito('pedido_ja_saiu', 'O pedido já saiu para entrega: não dá mais para mudar a taxa nem o valor do motoboy')
    }
    const linha = await repo.ajustarEntrega(tx, a.lojaId, pedidoId, taxaCentavos, valorMotoboyCentavos)
    if (!linha) throw conflito('status_alterado', 'O pedido mudou de status, atualize a tela')
    await evento(tx, a, 'pedido.entrega_ajustada', 'pedido', pedidoId, {
      taxa_entrega_centavos: taxaCentavos, valor_motoboy_centavos: valorMotoboyCentavos,
    })
    await emitir(tx, a.lojaId, pedidoId, linha.status)
    return {
      pedido_id: pedidoId, taxa_entrega_centavos: taxaCentavos, valor_motoboy_centavos: valorMotoboyCentavos,
      total_centavos: linha.total_centavos,
    }
  })
}

// ----------------------------------------------------------------------------- corrida

/** Trava a corrida e exige que ainda esteja em `montando` (composicao so nesse estado). */
async function corridaEmMontagem(tx: Executor, a: AtorEscopo, id: string) {
  const c = await repo.travarCorrida(tx, a.lojas, id)
  if (!c) throw naoEncontrado('Corrida não encontrada')
  if (c.status !== 'montando') throw conflito('corrida_imutavel', 'Corrida já despachada: composição travada')
  return c
}

/**
 * Adiciona pedidos (ja com a corrida travada). Ordem de entrada = ordem de parada. Na esteira unica
 * os pedidos podem ser de lojas diferentes: cada um leva a linha do motoboy na SUA loja.
 */
async function adicionarTx(tx: Executor, a: AtorEscopo, corridaId: string, motoboyId: string | null, ids: string[]) {
  const unicos = [...new Set(ids)]
  const pedidos = await repo.travarPedidos(tx, a.lojas, unicos)
  if (pedidos.length !== unicos.length) throw naoEncontrado('Pedido não encontrado')
  for (const p of pedidos) {
    if (p.modalidade !== 'entrega') throw regraNegocio('pedido_nao_entrega', 'Pedido de retirada não entra em corrida')
    if (!COMPONIVEIS.has(p.status)) throw regraNegocio('pedido_nao_despachavel', 'Pedido fora de estado despachável')
    if (p.corrida_id) throw conflito('pedido_em_corrida', 'Pedido já está numa corrida')
  }
  const porLoja = new Map<string, { id: string; nome: string } | null>()
  const motoboyDaLoja = async (loja: string) => {
    if (!motoboyId) return null
    if (!porLoja.has(loja)) porLoja.set(loja, await motoboyParaLoja(tx, a, motoboyId, loja))
    return porLoja.get(loja) ?? null
  }
  const porId = new Map(pedidos.map((p) => [p.id, p]))
  let ordem = await repo.proximaOrdem(tx, a.lojas, corridaId)
  for (const id of unicos) {
    const p = porId.get(id)!
    const linha = await repo.entrarNaCorrida(tx, p.loja_id, id, corridaId, ordem++, await motoboyDaLoja(p.loja_id))
    // Guarda de concorrencia: o UPDATE so pega pedido ainda sem corrida.
    if (!linha) throw conflito('pedido_em_corrida', 'Pedido já está numa corrida')
    await emitir(tx, p.loja_id, id, linha.status)
  }
  await evento(tx, a, 'corrida.pedidos_adicionados', 'corrida', corridaId, { pedidos: unicos.length })
}

export async function criarCorrida(
  pool: Pool, a0: Ator, e: { motoboy_id?: string | undefined; pedido_ids?: string[] | undefined },
): Promise<CorridaDto> {
  const { id, a } = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    // A corrida nasce na loja ativa: o motoboy dela e a linha dele nessa loja.
    const motoboy = e.motoboy_id ? await motoboyParaLoja(tx, a, e.motoboy_id, a.lojaId) : null
    const novo = await repo.criarCorrida(tx, a.lojaId, motoboy?.id ?? null)
    await evento(tx, a, 'corrida.criada', 'corrida', novo, { motoboy_id: motoboy?.id ?? null })
    if (e.pedido_ids?.length) await adicionarTx(tx, a, novo, motoboy?.id ?? null, e.pedido_ids)
    return { id: novo, a }
  })
  return corridaDto(pool, a, id)
}

export async function adicionarPedidos(pool: Pool, a0: Ator, corridaId: string, ids: string[]): Promise<CorridaDto> {
  const a = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    const c = await corridaEmMontagem(tx, a, corridaId)
    await adicionarTx(tx, naLoja(a, c.loja_id), corridaId, c.motoboy_id, ids)
    return a
  })
  return corridaDto(pool, a, corridaId)
}

export async function removerPedido(pool: Pool, a0: Ator, corridaId: string, pedidoId: string): Promise<CorridaDto> {
  const a = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    const c = await corridaEmMontagem(tx, a, corridaId)
    const soltos = await repo.liberarPedidos(tx, a.lojas, corridaId, c.motoboy_id, pedidoId)
    if (soltos.length === 0) throw naoEncontrado('Pedido não está nesta corrida')
    await repo.renumerarParadas(tx, a.lojas, corridaId)
    await evento(tx, naLoja(a, c.loja_id), 'corrida.pedido_removido', 'corrida', corridaId)
    await emitir(tx, soltos[0]!.loja_id, pedidoId, soltos[0]!.status)
    return a
  })
  return corridaDto(pool, a, corridaId)
}

export async function reordenar(pool: Pool, a0: Ator, corridaId: string, ids: string[]): Promise<CorridaDto> {
  const a = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    const c = await corridaEmMontagem(tx, a, corridaId)
    const atuais = await repo.idsDaCorrida(tx, a.lojas, corridaId)
    const pedida = new Set(ids)
    const completa =
      pedida.size === ids.length && ids.length === atuais.length && atuais.every((x) => pedida.has(x))
    if (!completa) {
      throw regraNegocio('ordem_invalida', 'Informe exatamente os pedidos da corrida, sem repetir')
    }
    await repo.gravarOrdem(tx, a.lojas, corridaId, ids)
    await evento(tx, naLoja(a, c.loja_id), 'corrida.reordenada', 'corrida', corridaId)
    return a
  })
  return corridaDto(pool, a, corridaId)
}

/** Motoboy da corrida: propaga a todos os pedidos dela. Vale em `montando` e `despachada`. */
export async function atribuirMotoboyCorrida(
  pool: Pool, a0: Ator, corridaId: string, motoboyId: string,
): Promise<CorridaDto> {
  const a = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    const c = await repo.travarCorrida(tx, a.lojas, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'concluida') throw conflito('corrida_encerrada', 'Corrida já encerrada')
    const m = await motoboyParaLoja(tx, a, motoboyId, c.loja_id)
    if (c.motoboy_id === m.id) return a
    await exigirMotoboyEmTodasAsLojas(tx, a, m.id, await repo.lojasDaCorrida(tx, a.lojas, corridaId))
    await repo.definirMotoboyCorrida(tx, c.loja_id, corridaId, m.id)
    const afetados = await repo.propagarMotoboy(tx, a.lojas, corridaId, m)
    await evento(tx, naLoja(a, c.loja_id), c.motoboy_id ? 'corrida.motoboy_trocado' : 'corrida.motoboy_atribuido', 'corrida', corridaId, {
      de: c.motoboy_id, para: m.id,
    })
    for (const p of afetados) await emitir(tx, p.loja_id, p.id, p.status)
    return a
  })
  return corridaDto(pool, a, corridaId)
}

/** Despachar: exige motoboy e >= 1 pedido; idempotente (ja despachada devolve como esta). */
export async function despachar(
  pool: Pool, a0: Ator, corridaId: string, confirmouForaDaArea = false,
): Promise<CorridaDto> {
  let semEnvio: 'sem_numero' | 'sem_telefone' | null = null
  const a = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    const c = await repo.travarCorrida(tx, a.lojas, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'despachada') return a
    if (c.status === 'concluida') throw conflito('corrida_encerrada', 'Corrida já encerrada')
    if (!c.motoboy_id) throw regraNegocio('corrida_sem_motoboy', 'Atribua um motoboy antes de despachar')
    const ids = await repo.idsDaCorrida(tx, a.lojas, corridaId)
    if (ids.length === 0) throw regraNegocio('corrida_vazia', 'Adicione ao menos um pedido antes de despachar')
    const naCozinha = await repo.pedidosDaCorridaNaCozinha(tx, a.lojas, corridaId)
    if (naCozinha.length > 0) {
      throw regraNegocio(
        'pedido_nao_pronto',
        `Ainda na cozinha, não pode sair: ${naCozinha.map((p) => p.codigo).join(', ')}. Espere ficar pronto ou tire da corrida.`,
      )
    }
    const paradas = await repo.paradasDasCorridas(tx, a.lojas, [corridaId])
    const zonasDaCorrida = await zonasDasLojas(tx, a.lojas)
    exigirConfirmacaoForaDaArea(zonasDaCorrida, paradas, confirmouForaDaArea)
    await repassePadraoForaDaArea(tx, zonasDaCorrida, paradas, confirmouForaDaArea)
    const m = await motoboyParaLoja(tx, a, c.motoboy_id, c.loja_id)
    await exigirMotoboyEmTodasAsLojas(tx, a, m.id, await repo.lojasDaCorrida(tx, a.lojas, corridaId))
    const afetados = await repo.propagarMotoboy(tx, a.lojas, corridaId, m)
    await repo.marcarDespachada(tx, c.loja_id, corridaId)
    // G2 do despacho: ao sair a corrida, os pedidos preparados vao a `saiu_entrega` pela maquina de
    // estados do pedido (origem unica permitida: `pronto`). Idempotente e sem mover novo/entregue.
    const saiuEntrega = await repo.marcarPedidosSaiuEntrega(tx, a.lojas, corridaId)
    await evento(tx, naLoja(a, c.loja_id), 'corrida.despachada', 'corrida', corridaId, {
      pedidos: ids.length, saiu_entrega: saiuEntrega.length,
    })
    // Realtime: motoboy propagado + status que mudou para saiu_entrega (dedup por pedido).
    const estados = new Map<string, { status: string; loja: string }>()
    for (const p of afetados) estados.set(p.id, { status: p.status, loja: p.loja_id })
    for (const p of saiuEntrega) estados.set(p.id, { status: p.status, loja: p.loja_id })
    for (const [id, x] of estados) await emitir(tx, x.loja, id, x.status)
    // O aviso ao motoboy nao bloqueia o despacho: so diz ao dono quando ele nao foi enfileirado.
    if (saiuEntrega.length > 0) semEnvio = await repo.motivoAvisoMotoboySemEnvio(tx, c.loja_id, m.id, saiuEntrega.map((p) => p.id))
    return a
  })
  const dto = await corridaDto(pool, a, corridaId)
  return semEnvio ? { ...dto, aviso_motoboy_sem_envio: semEnvio } : dto
}

/** Concluir: so corrida despachada; idempotente. Entrega os pedidos que estavam na rua. Corrida em `montando` ainda nao saiu (409). */
export async function concluir(
  pool: Pool, a0: Ator, corridaId: string, formas: Record<string, FormaPagamento | 'fiado'> = {},
): Promise<CorridaDto> {
  const a = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    const c = await repo.travarCorrida(tx, a.lojas, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'concluida') return a
    if (c.status === 'montando') throw conflito('corrida_nao_despachada', 'Corrida ainda não foi despachada')
    // A forma de pagamento é obrigatória em cada entrega: quem já tem forma, fiado ou pagamento
    // entra direto; o resto exige a forma no corpo. Falta uma? Nada muda (a transação desfaz).
    const naRua = await repo.pedidosNaRuaDaCorrida(tx, a.lojas, corridaId)
    const faltam: string[] = []
    for (const p of naRua) {
      if (!(await repo.registrarFormaNaEntrega(tx, p.loja_id, p.id, formas[p.id]))) faltam.push(p.codigo)
    }
    if (faltam.length > 0) {
      throw regraNegocio('forma_pagamento_obrigatoria', `Escolha a forma de pagamento para entregar: ${faltam.join(', ')}`)
    }
    await repo.marcarConcluida(tx, c.loja_id, corridaId)
    // Corrida concluida = o motoboy voltou: os pedidos dela que estavam na rua ficam entregues,
    // senao seguem em "Saiu para entrega" e o motoboy continua contado como ocupado.
    const entregues = await repo.marcarPedidosEntregues(tx, a.lojas, corridaId)
    await evento(tx, naLoja(a, c.loja_id), 'corrida.concluida', 'corrida', corridaId, { entregues: entregues.length })
    for (const p of entregues) await emitir(tx, p.loja_id, p.id, p.status)
    return a
  })
  return corridaDto(pool, a, corridaId)
}

/**
 * Cancelar: so corrida em `montando`. Libera os pedidos e encerra a corrida (sem DELETE e sem
 * novo valor de enum: fica `concluida` sem `despachada_em`, exposto como `cancelada`). Idempotente.
 */
export async function cancelar(pool: Pool, a0: Ator, corridaId: string): Promise<CorridaDto> {
  const a = await comTransacao(pool, async (tx) => {
    const a = await comEscopo(tx, a0)
    const c = await repo.travarCorrida(tx, a.lojas, corridaId)
    if (!c) throw naoEncontrado('Corrida não encontrada')
    if (c.status === 'concluida' && c.despachada_em === null) return a
    if (c.status !== 'montando') throw conflito('corrida_ja_despachada', 'Corrida despachada não pode ser cancelada')
    const soltos = await repo.liberarPedidos(tx, a.lojas, corridaId, c.motoboy_id)
    await repo.marcarConcluida(tx, c.loja_id, corridaId)
    await evento(tx, naLoja(a, c.loja_id), 'corrida.cancelada', 'corrida', corridaId, { pedidos: soltos.length })
    for (const p of soltos) await emitir(tx, p.loja_id, p.id, p.status)
    return a
  })
  return corridaDto(pool, a, corridaId)
}

// ----------------------------------------------------------------------------- modo

export async function obterModo(pool: Pool, a: Ator): Promise<DespachoModoDto> {
  return { modo: (await repo.escopoDoDespacho(pool, a.lojaId, a.lojasVisiveis ?? [a.lojaId])).modo }
}

/**
 * Troca o modo do despacho da conta. Voltar para uma fila por loja com corrida aberta que leva
 * pedidos de mais de uma loja deixaria pedido escondido: o dono conclui ou cancela antes.
 */
export async function definirModo(pool: Pool, a: Ator, modo: DespachoModo): Promise<DespachoModoDto> {
  return comTransacao(pool, async (tx) => {
    // O modo vale para a conta toda: quem so alcanca uma loja nao muda a operacao das outras.
    if ((await repo.lojasAtivasForaDoEscopo(tx, a.lojaId, a.lojasVisiveis ?? [a.lojaId])) > 0) {
      throw proibido('O modo das entregas vale para todas as lojas da conta. Peça ao dono para mudar.')
    }
    if (modo === 'por_loja' && (await repo.corridasMistasAbertas(tx, a.lojaId)) > 0) {
      throw conflito(
        'corrida_mista_aberta',
        'Há corrida aberta com pedidos de mais de uma loja. Conclua ou cancele essas corridas antes de voltar para uma fila por loja.',
      )
    }
    await repo.gravarModo(tx, a.lojaId, modo)
    return { modo }
  })
}

// ----------------------------------------------------------------------------- painel

function paraPronto(p: repo.ParadaLinha, zonas: Zonas, zonasValor: ZonasComValor): PedidoProntoDto {
  const fora = foraDaArea(zonas, p)
  const ponto = p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null
  return {
    pedido_id: p.pedido_id,
    loja_id: p.loja_id,
    loja_nome: p.loja_nome,
    codigo: p.codigo,
    status: p.status as StatusPedido,
    total_centavos: p.total_centavos,
    zona_id: p.zona_id,
    zona_nome: p.zona_nome,
    valor_motoboy_centavos: p.valor_motoboy_centavos,
    fora_da_area: fora,
    sugestao_fora_da_area: fora ? sugerirForaDaArea(zonasValor.get(p.loja_id) ?? [], ponto) : null,
    ...camposPagamento(p),
    motoboy_id: p.motoboy_id,
    motoboy_nome: p.motoboy_nome,
    por_aplicativo: p.entrega_por_aplicativo,
    agendado_para: p.agendado_para,
    sinal_centavos: p.sinal_centavos,
    endereco: { resumo: p.endereco_resumo, bairro: p.bairro, lat: p.lat, lng: p.lng },
    criado_em: p.criado_em,
  }
}

/** Seletor leve de motoboys (so id, nome, veiculo, ativo): o front filtra os ativos. */
export async function seletorMotoboys(pool: Pool, a: Ator): Promise<MotoboySeletorListaDto> {
  return { itens: await repo.listarMotoboysSeletor(pool, a.lojaId) }
}

/** Read-model do painel: queries agregadas, sem N+1. Na esteira unica cobre todas as lojas do escopo. */
export async function painel(pool: Pool, a0: Ator): Promise<DespachoPainelDto> {
  const a = await comEscopo(pool, a0)
  const [prontos, retiradas, naRua, corridas, motoboys, zonas, zonasValor] = await Promise.all([
    repo.pedidosProntos(pool, a.lojas),
    repo.retiradasProntas(pool, a.lojas),
    repo.pedidosNaRua(pool, a.lojas),
    repo.listarCorridasAbertas(pool, a.lojas),
    repo.motoboysComCarga(pool, a.lojaId, a.lojasVisiveis ?? [a.lojaId], a.lojas),
    zonasDasLojas(pool, a.lojas),
    zonasComValorDasLojas(pool, a.lojas),
  ])
  const paradas = corridas.length ? await repo.paradasDasCorridas(pool, a.lojas, corridas.map((c) => c.id)) : []
  const porCorrida = new Map<string, repo.ParadaLinha[]>()
  for (const p of paradas) {
    const l = porCorrida.get(p.corrida_id!) ?? []
    l.push(p)
    porCorrida.set(p.corrida_id!, l)
  }
  const esteira = a.lojas.length > 1
  // Na esteira unica o motoboy e um so: o que ele leva nas outras lojas do grupo entra na carga dele.
  const cargas: MotoboyCargaDto[] = motoboys.map((m) =>
    esteira
      ? {
          ...m,
          corridas_abertas: m.corridas_abertas + m.corridas_abertas_outras_lojas,
          pedidos_em_aberto: m.pedidos_em_aberto + m.pedidos_em_aberto_outras_lojas,
          corridas_abertas_outras_lojas: 0,
          pedidos_em_aberto_outras_lojas: 0,
          ocupado_em_lojas: [],
        }
      : m,
  )
  return {
    modo: a.modo,
    lojas: a.lojas.map((id) => ({ id, nome: a.nomes.get(id) ?? '' })),
    pedidos_prontos: prontos.map((p) => paraPronto(p, zonas, zonasValor)),
    retiradas_prontas: retiradas.map((p) => paraPronto(p, zonas, zonasValor)),
    pedidos_na_rua: naRua.map((p) => paraPronto(p, zonas, zonasValor)),
    corridas: corridas.map((c) => paraCorrida(c, porCorrida.get(c.id) ?? [], zonas)),
    motoboys: cargas,
  }
}
