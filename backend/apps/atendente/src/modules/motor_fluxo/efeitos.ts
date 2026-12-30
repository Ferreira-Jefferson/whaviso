// Effetivador: o motor aplica os efeitos propostos pelo node, em ordem, numa transacao. Aqui mora
// a fronteira sagrada: o node PROPOE (estado, criar_endereco, criar_pedido, handoff, encerrar); o
// motor VALIDA e EFETIVA. O preco e a taxa do pedido sao calculados AQUI (servidor, centavos), a
// partir do cardapio vivo, nunca do conteudo da mensagem.
//
// A criacao do pedido e A PROVA DE FALHA: nenhuma regra de cardapio (item sumiu, opcao invalida,
// preco) pode subir erro e abortar a transacao do turno (senao a mensagem nunca e marcada
// processada e envenena a fila global). Linha que nao reprecifica e tratada por degradacao
// elegante: avisa o cliente e volta a confirmar/escolher, nunca cria pedido divergente em silencio
// nem deixa o cliente sem resposta. Criar pedido e idempotente por conversa (guarda pedido_id).
import type { EfeitoProposto, MensagemProposta } from '@whaviso/shared/contracts'
import type { ClienteMapas } from '@whaviso/shared/clientes'
import { ErroBanco, notificar, type PoolClient } from '@whaviso/shared/db'
import { TZ } from '@whaviso/shared/datas'
import { escolherZona, normalizarBairro } from '@whaviso/shared/zonas'
import type { ModoAtendente } from '@whaviso/shared/disponibilidade'
import { botoes, EFEITO, texto } from './acoes'
import { formatarQuando } from './encomenda'
import { FORA_DA_AREA, PEDIR_RUA, formatarPreco, menuCategorias } from './comum'
import { semBairroNoLogradouro } from '@whaviso/shared/texto'
import { bairroDeZonaNoTexto, enderecoForaDeTodaZona } from './area'
import { ErroMontagem, montarLinha, type LinhaSnapshot } from './cardapio'
import { resumoCarrinho } from './resumo'
import { BOTAO_CANCELAR, BOTAO_CONFIRMAR, BOTAO_MAIS } from './ids'
import { lerCardapioRaw, lerCobrancaDaLoja, lerEnderecoParaZona, lerZonas } from './repo_leitura'
import { montarCobrancaPix, type PixDecifra } from './pix'
import * as escrita from './repo_escrita'
import { cortarAoSaldo, estadoComSaldo, perguntaDoSaldo } from './estoque'
import { montarCardapio } from './montar_cardapio'
import { EstadoFluxo, type CardapioCtx, type LinhaCarrinho } from './tipos'
import { geocodificarComCache } from './geocache'

export interface DepsEfeito {
  tx: PoolClient
  lojaId: string
  conversaId: string
  numeroId: string
  clienteId: string
  destinatarioHash: string
  cardapio: CardapioCtx
  agora: Date
  /** Modo do atendente AGORA (disponibilidade da loja): ajusta a copy do aviso de pedido recebido. */
  modo: ModoAtendente
  /** Decifra da chave Pix (grant 0058). Ausente: o nó de pix degrada com aviso ao cliente. */
  pixDecifra?: PixDecifra
  /** Geocodificador do endereço (zona por raio ou polígono sem ponto gravado). Ausente: casa só com o ponto já gravado. */
  mapas?: ClienteMapas | null
}

export interface ResultadoEfeitos {
  estado: EstadoFluxo
  handoff: boolean
  encerrar: boolean
  /** Mensagens geradas pelo motor (aviso de pedido recebido, ou degradacao de carrinho). */
  mensagensExtra: MensagemProposta[]
  /** Endereço digitado fora de toda zona: estas mensagens trocam as do node (recusa e nova pergunta). */
  substituirMensagens?: MensagemProposta[]
}

const fmtData = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: '2-digit', month: '2-digit', day: '2-digit' })
function aammdd(agora: Date): string {
  return fmtData.format(agora).replace(/-/g, '')
}

/**
 * Aviso de pedido recebido. No modo `agendamento` deixa claro que o pedido foi AGENDADO e que a
 * entrega sai dentro do horario de atendimento (nunca promete entrega imediata). Puro (testavel).
 */
export function mensagemPedidoRecebido(
  codigo: string,
  totalCentavos: number,
  modo: ModoAtendente,
  agendadoPara: Date | null = null,
): string {
  if (agendadoPara) {
    return `Encomenda ${codigo} recebida para ${formatarQuando(agendadoPara)}! Total ${formatarPreco(totalCentavos)}. Avisamos por aqui quando começar o preparo.`
  }
  const base = `Pedido ${codigo} recebido! Total ${formatarPreco(totalCentavos)}.`
  if (modo === 'agendamento') {
    return `${base} Seu pedido foi agendado: a entrega sai dentro do horário de atendimento. Avisamos por aqui assim que começar o preparo.`
  }
  return `${base} Avisamos por aqui quando começar o preparo.`
}

export async function aplicarEfeitos(
  deps: DepsEfeito,
  base: EstadoFluxo,
  efeitos: readonly EfeitoProposto[],
): Promise<ResultadoEfeitos> {
  let estado = base
  let handoff = false
  let encerrar = false
  const mensagensExtra: MensagemProposta[] = []
  let substituirMensagens: MensagemProposta[] | undefined

  for (const efeito of efeitos) {
    if (efeito.tipo === EFEITO.estado) {
      estado = EstadoFluxo.parse((efeito.dados as { estado: unknown }).estado)
    } else if (efeito.tipo === EFEITO.criarEndereco) {
      const anterior = estado
      estado = await efetivarEndereco(deps, estado, efeito.dados)
      // Loja que resolve por área: o endereço digitado só segue se alguma zona o cobre.
      if (efeito.dados['conferirArea'] === true && estado.endereco_id && estado.endereco_id !== anterior.endereco_id
        && (await enderecoForaDeTodaZona(deps.tx, deps.lojaId, estado.endereco_id, deps.mapas, true))) {
        estado = { ...estado, etapa: 'endereco', aguardando: 'endereco_rua', endereco_id: null, rua_rascunho: null, bairro_rascunho: null, apresentados: [], falhas: 0 }
        substituirMensagens = [texto(`${FORA_DA_AREA} Vamos tentar outro endereço.`), texto(PEDIR_RUA)]
      }
    } else if (efeito.tipo === EFEITO.criarPedido) {
      estado = await criarPedido(deps, estado, mensagensExtra)
    } else if (efeito.tipo === EFEITO.cobrancaPix) {
      // So apos criarPedido (precisa do id/codigo/total). Nunca lanca: degrada com aviso.
      await montarCobrancaPix(deps.tx, deps.lojaId, deps.pixDecifra, estado, mensagensExtra)
    } else if (efeito.tipo === EFEITO.handoff) {
      handoff = true
    } else if (efeito.tipo === EFEITO.encerrar) {
      encerrar = true
    }
  }

  return { estado, handoff, encerrar, mensagensExtra, substituirMensagens }
}

async function efetivarEndereco(deps: DepsEfeito, estado: EstadoFluxo, dados: Record<string, unknown>): Promise<EstadoFluxo> {
  const logradouro = String(dados['logradouro'] ?? '').trim()
  const bruto = dados['bairro']
  let bairro = typeof bruto === 'string' && bruto.trim() ? bruto.trim() : null
  if (logradouro.length < 4) return estado
  // Loja mista não pergunta o bairro: se o texto da rua cita um bairro de zona, ele vale.
  if (!bairro && dados['conferirArea'] === true) bairro = bairroDeZonaNoTexto(await lerZonas(deps.tx, deps.lojaId), logradouro)
  const texto = (k: string): string | null => {
    const v = dados[k]
    return typeof v === 'string' && v.trim() ? v.trim() : null
  }
  // O bairro tem coluna própria: o logradouro grava só a rua (aviso e telas não repetem o bairro).
  const id = await escrita.criarEndereco(deps.tx, deps.lojaId, deps.clienteId, semBairroNoLogradouro(logradouro, bairro), bairro, {
    cep: texto('cep'),
    cidade: texto('cidade'),
  })
  return { ...estado, endereco_id: id }
}

interface Reprecificacao {
  linhas: LinhaSnapshot[]
  subtotal: number
  invalidas: number
  carrinhoValido: LinhaCarrinho[]
}

/** Reprecifica o carrinho contra o cardapio vivo SEM nunca lancar: conta e separa as linhas invalidas. */
function reprecificar(cardapio: CardapioCtx, carrinho: readonly LinhaCarrinho[]): Reprecificacao {
  const linhas: LinhaSnapshot[] = []
  const carrinhoValido: LinhaCarrinho[] = []
  let subtotal = 0
  let invalidas = 0
  for (const l of carrinho) {
    const item = cardapio.itensPorId.get(l.item_id)
    const grupos = cardapio.gruposPorItem.get(l.item_id)
    if (!item || !grupos) {
      invalidas += 1
      continue
    }
    try {
      const m = montarLinha(item, grupos, l)
      linhas.push(m)
      carrinhoValido.push(l)
      subtotal += m.total_centavos
    } catch (erro) {
      if (erro instanceof ErroMontagem) {
        invalidas += 1
        continue
      }
      throw erro
    }
  }
  return { linhas, subtotal, invalidas, carrinhoValido }
}

/** Forma do chat no vocabulário do pedido: cartão na entrega não distingue crédito de débito, vai como `outro`. */
function formaDoEstado(p: EstadoFluxo['pagamento']): 'pix' | 'dinheiro' | 'outro' | null {
  if (p === 'cartao') return 'outro'
  return p
}

/** Cria o pedido `novo` do carrinho (preco/taxa no servidor). Degrada sem criar se houver divergencia. */
async function criarPedido(deps: DepsEfeito, estado: EstadoFluxo, mensagensExtra: MensagemProposta[]): Promise<EstadoFluxo> {
  if (estado.pedido_id) return estado // ja criado nesta conversa: no-op

  const { linhas, subtotal, invalidas, carrinhoValido } = reprecificar(deps.cardapio, estado.carrinho)
  if (invalidas > 0 || linhas.length === 0) {
    return degradarCarrinho(deps, estado, carrinhoValido, mensagensExtra)
  }

  const { taxa, zonaId } = await resolverZona(deps, estado.endereco_id)
  const total = subtotal + taxa
  let inserido: { pedidoId: string; codigo: string }
  try {
    inserido = await inserirComCodigo(deps, estado, { subtotal, taxa, total, zonaId, agendadoPara: estado.agendado_para, formaPagamento: formaDoEstado(estado.pagamento), trocoPara: estado.troco_para_centavos ?? null }, linhas)
  } catch (erro) {
    if ((erro as { code?: string }).code !== SEM_SALDO) throw erro
    return refazerComSaldo(deps, estado, mensagensExtra)
  }
  const { pedidoId, codigo } = inserido
  if (estado.endereco_id) await escrita.marcarUsoEndereco(deps.tx, deps.lojaId, estado.endereco_id)

  await notificar(deps.tx, {
    tipo: 'pedido.atualizado',
    loja_id: deps.lojaId,
    payload: { pedido_id: pedidoId, loja_id: deps.lojaId, status: 'novo' },
  })
  await escrita.registrarEvento(deps.tx, { lojaId: deps.lojaId, tipo: 'pedido.criado', entidade: 'pedido', entidadeId: pedidoId })

  mensagensExtra.push({ tipo: 'texto', texto: mensagemPedidoRecebido(codigo, total, deps.modo, estado.agendado_para ? new Date(estado.agendado_para) : null) })
  return { ...estado, pedido_id: pedidoId, codigo }
}

/** Código do gatilho de estoque (migration 0138) para saldo insuficiente. */
const SEM_SALDO = 'WHV01'

/** Outro pedido levou o saldo no meio do fechamento: relê o cardápio e pergunta com o que sobrou. */
async function refazerComSaldo(deps: DepsEfeito, estado: EstadoFluxo, mensagensExtra: MensagemProposta[]): Promise<EstadoFluxo> {
  const cardapio = montarCardapio(await lerCardapioRaw(deps.tx, deps.lojaId), deps.agora)
  const corte = cortarAoSaldo(cardapio, estado.carrinho)
  if (corte.faltas.length > 0) {
    mensagensExtra.push(perguntaDoSaldo(cardapio, corte))
    return estadoComSaldo(estado, corte.carrinho)
  }
  // Saldo zerado: o item saiu do cardápio e vale a retirada de item indisponível.
  return degradarCarrinho({ ...deps, cardapio }, estado, reprecificar(cardapio, estado.carrinho).carrinhoValido, mensagensExtra)
}

/** Degradacao: nao cria pedido divergente. Avisa o cliente e volta a confirmar (ou a escolher). */
function degradarCarrinho(
  deps: DepsEfeito,
  estado: EstadoFluxo,
  carrinhoValido: LinhaCarrinho[],
  mensagensExtra: MensagemProposta[],
): EstadoFluxo {
  if (carrinhoValido.length === 0) {
    const menu = menuCategorias(deps.cardapio, 'Alguns itens ficaram indisponiveis. Vamos montar seu pedido de novo. Escolha uma categoria:')
    mensagensExtra.push(texto(menu.texto))
    return {
      ...estado, etapa: 'pedir_categoria', carrinho: [], apresentados: menu.ids,
      item_id: null, grupos_pendentes: [], opcoes_grupo: [], opcoes_ids: [], falhas: 0,
    }
  }
  const resumo = resumoCarrinho(deps.cardapio, carrinhoValido)
  mensagensExtra.push(
    botoes(`Um item ficou indisponível e foi retirado.\n${resumo.texto}\n\nPosso confirmar o restante?`, [
      { id: BOTAO_CONFIRMAR, rotulo: 'Confirmar' },
      { id: BOTAO_MAIS, rotulo: 'Adicionar mais' },
      { id: BOTAO_CANCELAR, rotulo: 'Cancelar' },
    ]),
  )
  return { ...estado, etapa: 'confirmar', carrinho: carrinhoValido, apresentados: [], falhas: 0 }
}

/**
 * Zona do endereço: a taxa do cliente e o id. O id vai no pedido para o motoboy receber o valor da
 * zona, como no pedido lançado à mão. Casa bairro, raio e polígono com a mesma regra da api
 * (`@whaviso/shared/zonas`), na ordem que a loja escolheu (bairro primeiro ou distância primeiro).
 * Sem ponto gravado no endereço, acha o ponto pelo geocodificador, só quando a loja tem zona de área
 * que decide o caso. Sem endereço ou zona que case: taxa 0 e sem zona.
 */
async function resolverZona(
  deps: DepsEfeito,
  enderecoId: string | null,
): Promise<{ taxa: number; zonaId: string | null }> {
  if (!enderecoId) return { taxa: 0, zonaId: null }
  const endereco = await lerEnderecoParaZona(deps.tx, deps.lojaId, enderecoId)
  if (!endereco) return { taxa: 0, zonaId: null }
  const zonas = await lerZonas(deps.tx, deps.lojaId)
  if (zonas.length === 0) return { taxa: 0, zonaId: null }
  const { modo, cidade, uf } = await lerCobrancaDaLoja(deps.tx, deps.lojaId)

  let { lat, lng } = endereco
  const bairroNorm = endereco.bairro ? normalizarBairro(endereco.bairro) : null
  const porBairro = zonas.some((z) => z.tipo === 'bairro' && z.bairro !== null && bairroNorm !== null && normalizarBairro(z.bairro) === bairroNorm)
  const precisaDeArea = zonas.some((z) => z.tipo !== 'bairro')
  const precisaDoPonto = precisaDeArea && !(porBairro && modo === 'bairro')
  if ((lat === null || lng === null) && precisaDoPonto && deps.mapas) {
    const consulta = montarConsulta({ ...endereco, cidade: endereco.cidade ?? cidade, uf: endereco.uf ?? uf })
    const r = consulta ? await geocodificarComCache(deps.lojaId, deps.mapas, consulta) : null
    if (r?.ok) {
      lat = r.valor.lat
      lng = r.valor.lng
      await escrita.gravarPontoDoEndereco(deps.tx, deps.lojaId, enderecoId, lat, lng)
    }
  }
  const zona = escolherZona(zonas, { bairro: endereco.bairro, lat, lng }, modo)
  return { taxa: zona?.taxa_cliente_centavos ?? 0, zonaId: zona?.id ?? null }
}

/** Texto do endereço para o geocodificador (só campos de endereço, nunca nome nem telefone: LGPD). */
export function montarConsulta(e: { logradouro: string; numero: string | null; bairro: string | null; cidade: string | null; uf: string | null; cep: string | null }): string | null {
  const logradouro = e.logradouro.trim()
  if (!logradouro) return null
  const rua = [logradouro, e.numero?.trim()].filter(Boolean).join(', ')
  const cidadeUf = [e.cidade?.trim(), e.uf?.trim()].filter(Boolean).join(' - ')
  return [rua, e.bairro?.trim(), cidadeUf, e.cep?.trim(), 'Brasil'].filter(Boolean).join(', ').slice(0, 500)
}

/**
 * Insere o pedido e suas linhas, com retry curto se o codigo diario colidir (unique por loja).
 * Cada tentativa roda num SAVEPOINT: um conflito desfaz so a tentativa (nao aborta a transacao do
 * turno), e a proxima recalcula o codigo. Concorrencia entre lojas diferentes nao colide.
 */
async function inserirComCodigo(
  deps: DepsEfeito,
  estado: EstadoFluxo,
  valores: { subtotal: number; taxa: number; total: number; zonaId: string | null; agendadoPara: string | null; formaPagamento: 'pix' | 'dinheiro' | 'outro' | null; trocoPara: number | null },
  linhas: LinhaSnapshot[],
): Promise<{ pedidoId: string; codigo: string }> {
  const dia = aammdd(deps.agora)
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    await deps.tx.query('savepoint sp_pedido')
    try {
      const codigo = await escrita.proximoCodigo(deps.tx, deps.lojaId, dia)
      const pedidoId = await escrita.inserirPedido(deps.tx, {
        lojaId: deps.lojaId, clienteId: deps.clienteId, conversaId: deps.conversaId, numeroId: deps.numeroId,
        enderecoId: estado.endereco_id, codigo, ...valores,
      })
      for (const l of linhas) await escrita.inserirLinha(deps.tx, deps.lojaId, pedidoId, l)
      // A baixa de estoque roda agora, dentro do savepoint, e não no COMMIT: sem saldo, o turno ainda responde.
      await deps.tx.query('set constraints public.trg_pedido_baixa_estoque immediate')
      await deps.tx.query('set constraints public.trg_pedido_baixa_estoque deferred')
      await deps.tx.query('release savepoint sp_pedido')
      return { pedidoId, codigo }
    } catch (erro) {
      await deps.tx.query('rollback to savepoint sp_pedido')
      if (erro instanceof ErroBanco && erro.tipo === 'unique' && tentativa < 2) continue
      throw erro
    }
  }
  throw new Error('não foi possível gerar código de pedido')
}
