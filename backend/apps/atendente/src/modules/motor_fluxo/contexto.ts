// Montagem do contexto do turno: a partir da mensagem reivindicada e da conversa travada, carrega
// loja, cliente, ultimo endereco, cardapio VIVO e status do pedido corrente, e normaliza a entrada.
// Tudo filtrado pela loja_id da conversa (SEC-001/002). O estado do fluxo vem de conversas.contexto;
// forma invalida/ausente cai no estado inicial (saudacao).
import type { PoolClient } from '@whaviso/shared/db'
import type { ClienteMapas } from '@whaviso/shared/clientes'
import type { Logger } from '@whaviso/shared/logger'
import { modoAtendente } from '@whaviso/shared/disponibilidade'
import { enderecoForaDeTodaZona } from './area'
import { botaoIgual, normalizarMensagem } from './entrada'
import { BOTAO_END_ULTIMO } from './ids'
import { resolverFonte, type FonteFluxo } from './fluxo_fonte'
import { montarCardapio } from './montar_cardapio'
import * as leitura from './repo_leitura'
import { EstadoFluxo, estadoInicial, type EntradaTurno } from './tipos'

export interface ContextoTurno {
  entrada: EntradaTurno
  conversaId: string
  lojaId: string
  numeroId: string
  clienteId: string
  destinatarioHash: string
  /** Grafo (publicado ou padrao) que DIRIGE este turno e a versao fixada na conversa. */
  fonte: FonteFluxo
}

/** Pausa em vigor agora: pausada e (sem prazo ou prazo ainda no futuro). Relogio do turno (injetavel). */
function pausadaAgora(loja: leitura.LojaRow, agora: Date): boolean {
  return loja.pausada && (loja.pausada_ate === null || loja.pausada_ate.getTime() > agora.getTime())
}

function lerEstado(contexto: unknown): EstadoFluxo {
  const parsed = EstadoFluxo.safeParse(contexto)
  return parsed.success ? parsed.data : estadoInicial()
}

export async function montarContexto(
  tx: PoolClient,
  claim: leitura.MensagemClaim,
  conversa: leitura.ConversaCtx,
  agora: Date,
  logger: Logger,
  cardapioPreCarregado?: leitura.CardapioRaw,
  mapas?: ClienteMapas | null,
): Promise<ContextoTurno | null> {
  // Sequencial: a transacao do turno usa um unico PoolClient (sem queries concorrentes).
  const loja = await leitura.lerLoja(tx, conversa.loja_id)
  const cliente = await leitura.lerCliente(tx, conversa.loja_id, conversa.cliente_id)
  if (!loja || !cliente) return null

  const estadoLido = lerEstado(conversa.contexto)
  // Grafo que dirige este turno: a versao fixada na conversa, ou a publicada vigente (que o motor
  // fixa agora, se a conversa ainda nao fixou). Conversa termina na versao em que comecou.
  const fonte = await resolverFonte(tx, conversa.loja_id, estadoLido.fluxo_versao_id, logger)
  let estado: EstadoFluxo = { ...estadoLido, fluxo_versao_id: fonte.versaoId }

  // Pre-carregado (fora do lock da conversa) so vale se a loja do claim e a da conversa; senao le agora.
  const cardapioRaw =
    cardapioPreCarregado && claim.loja_id === conversa.loja_id
      ? cardapioPreCarregado
      : await leitura.lerCardapioRaw(tx, conversa.loja_id)
  const ultimoEndereco = await leitura.lerUltimoEndereco(tx, conversa.loja_id, conversa.cliente_id)
  const pixDisponivel = await leitura.lojaTemPix(tx, conversa.loja_id)
  const pedeCidadeOuCep = await leitura.lojaSoTemZonaDeArea(tx, conversa.loja_id)
  // Loja que resolve por área (inclui a mista em "Por distância"): sem menu de bairros.
  const zonasBairros = pedeCidadeOuCep ? [] : await leitura.lerZonasBairros(tx, conversa.loja_id)
  // Só no toque em "Último endereço": evita geocodificar a cada turno.
  const evento = normalizarMensagem(claim)
  const ultimoEnderecoForaDaArea = pedeCidadeOuCep && ultimoEndereco && botaoIgual(evento, BOTAO_END_ULTIMO)
    ? await enderecoForaDeTodaZona(tx, conversa.loja_id, ultimoEndereco.id, mapas)
    : false
  const encomenda = await leitura.lerEncomenda(tx, conversa.loja_id)
  // Loja fora do ar: desativada pelo dono ou suspensa pela plataforma. Quando volta, o aviso já dado sai
  // do estado, para o próximo período fora do ar avisar de novo.
  const foraDoAr = !loja.ativo || loja.suspensa
  if (!foraDoAr) delete estado.aviso_fora_do_ar
  let pedidoStatus = estado.pedido_id
    ? await leitura.lerStatusPedido(tx, conversa.loja_id, estado.pedido_id)
    : null
  // Pedido entregue ou cancelado não prende a conversa: a próxima mensagem começa um pedido novo, do
  // início do fluxo (cida-r15-002). Mantém a versão do fluxo e a marca de suspeito já tratado.
  if (pedidoStatus === 'entregue' || pedidoStatus === 'cancelado') {
    estado = { ...estadoInicial(), fluxo_versao_id: estado.fluxo_versao_id, ...(estado.suspeito_tratado ? { suspeito_tratado: true } : {}) }
    pedidoStatus = null
  }

  // Modo do atendente derivado da disponibilidade da loja (fonte unica, regras-negocio/05): o motor
  // nao tem horario proprio. atendimento|agendamento|fechado guia a comunicacao dos nodes.
  const dados = await leitura.lerDisponibilidade(tx, conversa.loja_id, agora)
  const agendamento = await leitura.lerAgendamento(tx, conversa.loja_id)
  const modo = modoAtendente(dados, agendamento, agora)

  const entrada: EntradaTurno = {
    evento,
    estado,
    disponibilidade: dados,
    loja: { id: loja.id, nome: loja.nome, modo, pausada_agora: pausadaAgora(loja, agora), fora_do_ar: foraDoAr },
    cliente: { id: cliente.id, nome: cliente.nome, telefone_hash: cliente.telefone_hash, suspeito: cliente.suspeito },
    cardapio: montarCardapio(cardapioRaw, agora),
    ultimoEnderecoId: ultimoEndereco?.id ?? null,
    ultimoEnderecoBairro: ultimoEndereco?.bairro ?? null,
    zonasBairros,
    encomenda,
    pedeCidadeOuCep,
    ultimoEnderecoForaDaArea,
    pixDisponivel,
    pedidoStatus,
    agora,
  }
  return {
    entrada,
    conversaId: conversa.id,
    lojaId: conversa.loja_id,
    numeroId: conversa.numero_whatsapp_id,
    clienteId: conversa.cliente_id,
    destinatarioHash: cliente.telefone_hash,
    fonte,
  }
}
