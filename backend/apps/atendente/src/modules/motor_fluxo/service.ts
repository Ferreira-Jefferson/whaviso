// Orquestra um turno do motor deterministico, numa transacao:
//   1. reivindica a proxima mensagem de entrada (claim FOR UPDATE SKIP LOCKED) e trava a conversa
//      (serializa o turno por conversa);
//   2. conversa em handoff humano ('humano') ou encerrada: NAO responde, so marca processada;
//   3. senao monta o contexto (loja/cliente/cardapio vivo/estado), roda o node da etapa atual,
//      efetiva os efeitos (estado, endereco, pedido, handoff, encerrar), enfileira as respostas em
//      `envios` e registra as mensagens de saida, e marca a entrada processada.
// O node e deterministico (sem LLM); so o TEXTO LIVRE de etapas que declaram `usaLlm` passa antes
// pelo harness (propoe) e o motor efetiva. NUNCA loga telefone nem conteudo (so ids, etapa e desfecho).
import type { ClienteMapas } from '@whaviso/shared/clientes'
import { comTransacao, notificar, type Pool, type PoolClient } from '@whaviso/shared/db'
import type { Logger } from '@whaviso/shared/logger'
import { SaidaNode, type MensagemProposta, type NodeContext, type NodeContract, type NodeRegistry } from '@whaviso/shared/contracts'
import type { ResultadoHarness } from '../../shared/harness'
import { botoes, texto } from './acoes'
import { mensagemFechada, mensagemForaDoAr, mensagemPausada, promptPagamento, sinalDaConversa } from './comum'
import { montarContexto, type ContextoTurno } from './contexto'
import {
  conversouHaPouco, estaForaDasCampanhas, gravarConsentimento, MENSAGEM_SAIU, MENSAGEM_VOLTOU,
  pedidoDeCampanha, respondeACampanha,
} from './campanha'
import { agendamentoPendente } from './nodes/confirmar'
import { aplicarEfeitos } from './efeitos'
import { comLogGeocodificador } from './geocache'
import { configDaEtapa } from './fluxo_fonte'
import { BOTAO_CANCELAR, BOTAO_CONFIRMAR, BOTAO_MAIS, BOTAO_PAG_CARTAO, BOTAO_PAG_DINHEIRO, BOTAO_PAG_PIX } from './ids'
import { claimMensagem, lerCardapioRaw, lockConversa, type MensagemClaim } from './repo_leitura'
import { cortarAoSaldo, estadoComSaldo, perguntaDoSaldo, type CorteDeSaldo } from './estoque'
import { contarFalha, degradarFalha, desistirDaMensagem, esquecerFalha, MAX_TENTATIVAS } from './falhas'
import type { PixDecifra } from './pix'
import * as escrita from './repo_escrita'
import { resumoCarrinho } from './resumo'
import { classificarConfirmacao } from './confirmacao_llm'
import { pedeHumano } from '@whaviso/shared/texto'
import { respostaSimNao } from './entrada'
import { classificarOpcao } from './opcao_llm'
import { lerQuando } from './encomenda'
import { lerQuandoComLlm } from './encomenda_llm'
import { escolherNoTurno, passoDeLista } from './opcoes'
import { consultarHarness, elegivelNaSaudacao, elegivelParaHarness, validarRascunho, type LlmMotor } from './texto_livre'
import { ETAPA_INICIAL, type EntradaTurno, type EstadoFluxo } from './tipos'

export type Desfecho = 'processada' | 'suprimida' | 'descartada' | 'falhou' | 'vazio'

export interface DepsMotor {
  pool: Pool
  logger: Logger
  registry: NodeRegistry
  /** Caminho LLM do texto livre (harness). Ausente: o motor segue so por botoes e regras. */
  llm?: LlmMotor
  /** Decifra da chave Pix (grant 0058), da MASTER_KEY. Ausente: o nó de pix degrada com aviso. */
  pixDecifra?: PixDecifra
  /** Geocodificador (zona por raio ou polígono). Ausente: o endereço só casa com o ponto já gravado. */
  mapas?: ClienteMapas | null
  /** relogio injetavel (testes). */
  agora?: () => Date
  /** restringe o claim a uma conversa (testes/drain direcionado); omitido = global. */
  conversaId?: string
}

/**
 * Processa no maximo UMA mensagem de entrada. Devolve o desfecho. Erro que derruba a transacao nao sobe:
 * a conversa entra em `falharam` (fica para a proxima passada) e a mensagem, na terceira falha, sai da
 * fila com a conversa entregue a uma pessoa.
 */
export async function processarProximaMensagem(deps: DepsMotor, falharam = new Set<string>()): Promise<Desfecho> {
  let claim: MensagemClaim | null = null
  try {
    const desfecho = await processarNaTransacao(deps, falharam, (c) => { claim = c })
    if (claim) esquecerFalha((claim as MensagemClaim).id)
    return desfecho
  } catch (erro) {
    const presa = claim as MensagemClaim | null
    // Sem mensagem reivindicada o problema e do banco, nao da mensagem.
    if (!presa) throw erro
    falharam.add(presa.conversa_id)
    const tentativa = contarFalha(presa.id)
    deps.logger.error({ conversa_id: presa.conversa_id, tentativa, err: erro }, 'mensagem de entrada falhou')
    if (tentativa >= MAX_TENTATIVAS) {
      await desistirDaMensagem(deps.pool, deps.logger, presa).catch((e: unknown) => {
        deps.logger.error({ conversa_id: presa.conversa_id, err: e }, 'não foi possível tirar a mensagem da fila')
      })
    }
    return 'falhou'
  }
}

async function processarNaTransacao(
  deps: DepsMotor,
  falharam: ReadonlySet<string>,
  reivindicou: (claim: MensagemClaim) => void,
): Promise<Desfecho> {
  const agora = deps.agora?.() ?? new Date()
  return comTransacao(deps.pool, async (tx: PoolClient) => {
    const claim = await claimMensagem(tx, deps.conversaId, [...falharam])
    if (!claim) return 'vazio'
    reivindicou(claim)

    // Cardapio lido ANTES de travar a conversa (so depende da loja do claim): encurta o tempo de
    // FOR UPDATE na conversa. Sem cache (preco/disponibilidade sempre vivos).
    const cardapioRaw = await lerCardapioRaw(tx, claim.loja_id)

    const conversa = await lockConversa(tx, claim.conversa_id)
    if (!conversa) {
      await escrita.marcarProcessada(tx, claim.id)
      return 'descartada'
    }

    // Handoff humano ou conversa encerrada: o motor nao responde (so consome a mensagem). Excecao: o
    // cliente que pede, com todas as letras, para parar de receber promocoes.
    const parouPromocoes = conversa.status === 'humano' && pedidoDeCampanha(claim.tipo, claim.conteudo) === 'sair'
    if (conversa.status !== 'ia' && !parouPromocoes) {
      await escrita.marcarProcessada(tx, claim.id)
      deps.logger.info({ conversa_id: conversa.id, status: conversa.status }, 'turno suprimido')
      return 'suprimida'
    }

    const ctx = await montarContexto(tx, claim, conversa, agora, deps.logger, cardapioRaw, comLogGeocodificador(deps.mapas ?? null, deps.logger, conversa.loja_id, conversa.id))
    if (!ctx) {
      await escrita.marcarProcessada(tx, claim.id)
      return 'descartada'
    }

    // Backstop anti-poison: erro inesperado no turno NAO pode abortar a transacao sem consumir a
    // mensagem (senao a fila global trava neste inbound). Desfaz so o turno (savepoint), consome a
    // mensagem e passa a conversa para um humano, para o cliente nao ficar sem resposta.
    await tx.query('savepoint sp_turno')
    try {
      await rodarTurno(deps, tx, ctx, claim.id)
    } catch (erro) {
      await tx.query('rollback to savepoint sp_turno')
      deps.logger.error({ conversa_id: ctx.conversaId, err: erro }, 'turno falhou: consumindo mensagem e acionando humano')
      await degradarFalha(tx, ctx, claim.id)
    }
    return 'processada'
  })
}

/**
 * Etapas da trilha de ACEITE de pedido: com a loja pausada (G7), nenhuma delas avanca o pedido. So
 * `acompanhar` (status de um pedido ja feito, leitura pura) segue respondendo com a loja pausada.
 */
const ETAPAS_ACEITE: ReadonlySet<string> = new Set([
  'saudacao', 'pedir_categoria', 'montar_pedido', 'confirmar', 'endereco', 'pagamento',
])

/** Config publicada do node da etapa, validada pelo proprio schema; invalida cai no default (`{}`). */
function configDoNode(node: NodeContract, ctx: ContextoTurno, etapa: string): unknown {
  const bruta = configDaEtapa(ctx.fonte.grafo, etapa)
  const r = node.configSchema.safeParse(bruta)
  return r.success ? r.data : node.configSchema.parse({})
}

async function rodarTurno(deps: DepsMotor, tx: PoolClient, ctx: ContextoTurno, mensagemId: string): Promise<void> {
  const { entrada } = ctx
  const etapa = entrada.estado.etapa

  if (await tratarCampanha(deps, tx, ctx, mensagemId)) return

  // Loja desativada ou suspensa: nenhum pedido novo. Aviso neutro, sem o motivo e uma vez só. Pedido já
  // feito segue sendo acompanhado.
  if (entrada.loja.fora_do_ar && ETAPAS_ACEITE.has(etapa)) {
    await escrita.salvarContexto(tx, ctx.conversaId, { ...entrada.estado, aviso_fora_do_ar: true })
    if (!entrada.estado.aviso_fora_do_ar) await enfileirar(tx, ctx, mensagemForaDoAr(), `${mensagemId}:0`)
    await escrita.marcarProcessada(tx, mensagemId)
    deps.logger.info({ conversa_id: ctx.conversaId, etapa_ate: etapa, motivo: 'loja_fora_do_ar' }, 'turno suprimido (fora do ar)')
    return
  }

  // Loja pausada (G7): a trilha de aceite nao cria nem avanca pedido; so informa e consome a mensagem.
  // Fixa a versao do fluxo antes de encerrar o turno (conversa nova ja nasce ancorada numa versao).
  if (entrada.loja.pausada_agora && ETAPAS_ACEITE.has(etapa)) {
    await escrita.salvarContexto(tx, ctx.conversaId, entrada.estado)
    await enfileirar(tx, ctx, mensagemPausada(entrada.loja.nome), `${mensagemId}:0`)
    await escrita.marcarProcessada(tx, mensagemId)
    deps.logger.info({ conversa_id: ctx.conversaId, etapa_ate: etapa, motivo: 'loja_pausada' }, 'turno suprimido (pausada)')
    return
  }

  // Cliente suspeito (marca da loja): passa para uma pessoa na 1a mensagem, antes do harness e do node.
  // O cliente recebe so um texto neutro e nunca sabe da marca. Uma vez por conversa: o marcador vive no
  // contexto, que o "devolver" do painel nao apaga, entao depois de devolver o robo atende normal.
  if (entrada.cliente.suspeito && !entrada.estado.suspeito_tratado) {
    await escrita.salvarContexto(tx, ctx.conversaId, { ...entrada.estado, suspeito_tratado: true })
    await passarParaHumano(tx, ctx, 'cliente_suspeito')
    await enfileirar(tx, ctx, texto('Olá! Vou te passar para uma pessoa da loja, só um momento.'), `${mensagemId}:0`)
    await escrita.marcarProcessada(tx, mensagemId)
    deps.logger.info({ conversa_id: ctx.conversaId, motivo: 'cliente_suspeito' }, 'turno transferido a pessoa')
    return
  }

  // Pedido explicito de uma pessoa ("falar com atendente"): passa a conversa a equipe na primeira vez,
  // em qualquer menu. Fora dos sub-passos de texto aguardado (endereco), onde o texto e dado, nao pedido.
  if (entrada.evento.tipo === 'texto' && entrada.estado.aguardando === null && pedeHumano(entrada.evento.texto)) {
    await escrita.salvarContexto(tx, ctx.conversaId, entrada.estado)
    await passarParaHumano(tx, ctx)
    await enfileirar(tx, ctx, texto('Tudo bem! Vou te passar para uma pessoa da loja, só um momento.'), `${mensagemId}:0`)
    await escrita.marcarProcessada(tx, mensagemId)
    deps.logger.info({ conversa_id: ctx.conversaId, etapa_ate: etapa, motivo: 'pediu_humano' }, 'turno transferido a pessoa')
    return
  }

  // Vale a situação da loja no momento de fechar o pedido, não a do começo da conversa.
  if (!entrada.estado.pedido_id && ETAPAS_COM_CARRINHO.has(etapa) && !estaDesistindo(entrada)) {
    if (entrada.loja.modo === 'fechado') {
      await escrita.salvarContexto(tx, ctx.conversaId, entrada.estado)
      await enfileirar(tx, ctx, mensagemFechada(entrada.loja.nome), `${mensagemId}:0`)
      await escrita.marcarProcessada(tx, mensagemId)
      deps.logger.info({ conversa_id: ctx.conversaId, etapa_ate: etapa, motivo: 'loja_fechada' }, 'turno suprimido (fechada)')
      return
    }
    if (semDataValida(entrada)) return pedirDataAntesDeFechar(deps, tx, ctx, mensagemId)
  }

  // O saldo pode ter mudado desde a escolha: confere de novo antes de avancar o pedido.
  if (!entrada.estado.pedido_id && ETAPAS_COM_CARRINHO.has(etapa) && !estaDesistindo(entrada)) {
    const corte = cortarAoSaldo(entrada.cardapio, entrada.estado.carrinho)
    if (corte.faltas.length > 0) return perguntarSaldo(tx, ctx, entrada.estado, corte, mensagemId)
  }

  const node = deps.registry.get(etapa) ?? deps.registry.get(ETAPA_INICIAL)
  if (!node) throw new Error('registry sem node inicial')

  // Texto livre fora do que o node consome de forma deterministica: o harness ENTENDE e PROPOE, o
  // motor efetiva abaixo. `sem_llm`/falha/proposta invalida seguem para o node (fluxo por botoes).
  // Na saudação, só a pergunta ou o pedido já na 1ª mensagem vai ao harness (como o node pedir_categoria).
  const noDoHarness = etapa === 'saudacao' && elegivelNaSaudacao(entrada) ? deps.registry.get('pedir_categoria') : node
  if (deps.llm && noDoHarness && elegivelParaHarness(noDoHarness, entrada) && (await tentarHarness(deps, deps.llm, tx, ctx, mensagemId))) return

  // Confirmação do pedido em texto que a lista fechada não reconhece: a LLM classifica a intenção.
  // confirmar/cancelar viram o clique do botão; alterar/duvida são respondidas aqui; o resto segue ao node
  // (repete a pergunta). Falha da LLM nunca confirma.
  let entradaNode: EntradaTurno = entrada
  if (deps.llm && elegivelParaConfirmacaoLlm(etapa, entrada)) {
    const r = await interpretarConfirmacao(deps, deps.llm, tx, ctx, mensagemId)
    if (r === 'tratado') return
    entradaNode = r
  }

  // Passo de lista (categoria, item, opção, bairro, endereço, pagamento, tipo de encomenda) em texto que o
  // casador único não reconheceu: a LLM só escolhe entre as opções oferecidas. Sem chave ou sem escolha
  // clara, o node repete a pergunta com as opções (falha fechada).
  if (deps.llm && entradaNode === entrada) {
    const r = await interpretarOpcao(deps.llm, tx, ctx, mensagemId)
    if (r === 'tratado') return
    entradaNode = r
  }

  // Data da encomenda que o leitor determinístico não entendeu: a LLM extrai dia e hora e o node pede a
  // confirmação do cliente antes de a data valer. Sem chave ou sem leitura clara, o node repete a pergunta.
  if (deps.llm && elegivelParaDataLlm(etapa, entradaNode)) {
    const quando = await lerQuandoComLlm(deps.llm, { lojaId: ctx.lojaId, textoCliente: entradaNode.evento.texto!, agora: entradaNode.agora })
    if (quando) entradaNode = { ...entradaNode, quandoSugerido: quando }
  }

  const nodeCtx: NodeContext = { loja_id: ctx.lojaId, conversa_id: ctx.conversaId }
  // O grafo publicado CONFIGURA o node determinístico (texto da saudacao, metodos de pagamento, ...);
  // sem config publicada, vale o default do node (comportamento do fluxo padrao, inalterado).
  const bruta = await node.executar(entradaNode, configDoNode(node, ctx, etapa), nodeCtx)
  const saida = SaidaNode.parse(bruta)

  const resultado = await aplicarEfeitos(
    {
      tx,
      lojaId: ctx.lojaId,
      conversaId: ctx.conversaId,
      numeroId: ctx.numeroId,
      clienteId: ctx.clienteId,
      destinatarioHash: ctx.destinatarioHash,
      cardapio: entrada.cardapio,
      agora: entrada.agora,
      modo: entrada.loja.modo,
      pixDecifra: deps.pixDecifra,
      mapas: comLogGeocodificador(deps.mapas ?? null, deps.logger, ctx.lojaId, ctx.conversaId),
    },
    entrada.estado,
    saida.efeitos,
  )

  // Quantidade recem-escolhida acima do saldo: a pergunta do saldo entra no lugar da confirmacao.
  if (!resultado.encerrar && !resultado.handoff && !resultado.estado.pedido_id && resultado.estado.etapa === 'confirmar') {
    const corte = cortarAoSaldo(entrada.cardapio, resultado.estado.carrinho)
    if (corte.faltas.length > 0) return perguntarSaldo(tx, ctx, resultado.estado, corte, mensagemId)
  }

  await escrita.salvarContexto(tx, ctx.conversaId, resultado.estado)

  if (resultado.encerrar) {
    await escrita.encerrarConversa(tx, ctx.conversaId)
  } else if (resultado.handoff) {
    await passarParaHumano(tx, ctx)
  }

  const mensagens = [...(resultado.substituirMensagens ?? saida.mensagens), ...resultado.mensagensExtra]
  for (let i = 0; i < mensagens.length; i++) {
    await enfileirar(tx, ctx, mensagens[i]!, `${mensagemId}:${i}`)
  }
  await escrita.marcarProcessada(tx, mensagemId)
  deps.logger.info(
    { conversa_id: ctx.conversaId, etapa_ate: resultado.estado.etapa, respostas: mensagens.length },
    'turno processado',
  )
}

/** Etapas em que o carrinho ja escolhido segue para virar pedido. */
const ETAPAS_COM_CARRINHO: ReadonlySet<string> = new Set(['confirmar', 'endereco', 'pagamento'])

/** Depois da confirmação, com a loja fechada e agendamento aceito, o pedido precisa de data no futuro. */
function semDataValida({ estado, loja, agora }: EntradaTurno): boolean {
  if (loja.modo !== 'agendamento' || estado.etapa === 'confirmar') return false
  return !estado.agendado_para || new Date(estado.agendado_para).getTime() <= agora.getTime()
}

async function pedirDataAntesDeFechar(deps: DepsMotor, tx: PoolClient, ctx: ContextoTurno, mensagemId: string): Promise<void> {
  const { estado, mensagem } = agendamentoPendente(ctx.entrada)
  await escrita.salvarContexto(tx, ctx.conversaId, estado)
  await enfileirar(tx, ctx, mensagem, `${mensagemId}:0`)
  await escrita.marcarProcessada(tx, mensagemId)
  deps.logger.info({ conversa_id: ctx.conversaId, motivo: 'agendamento_sem_data' }, 'data pedida antes de fechar')
}

/** Parar ou voltar a receber campanhas. Nao mexe no carrinho nem nos avisos de pedido. */
async function tratarCampanha(deps: DepsMotor, tx: PoolClient, ctx: ContextoTurno, mensagemId: string): Promise<boolean> {
  const { evento, estado } = ctx.entrada
  const pedido = pedidoDeCampanha(evento.tipo, evento.texto ?? null)
  if (!pedido) return false
  if (pedido === 'sair_curto') {
    if (estado.aguardando !== null || !(await respondeACampanha(tx, ctx.lojaId, ctx.clienteId))) return false
    const montando = !estado.pedido_id && estado.carrinho.length > 0
    if (montando && (await conversouHaPouco(tx, ctx.lojaId, ctx.clienteId))) return false
  }
  if (pedido === 'voltar' && !(await estaForaDasCampanhas(tx, ctx.clienteId))) return false

  const sair = pedido !== 'voltar'
  await gravarConsentimento(tx, ctx.lojaId, ctx.clienteId, sair)
  await escrita.salvarContexto(tx, ctx.conversaId, estado)
  await enfileirar(tx, ctx, texto(sair ? MENSAGEM_SAIU : MENSAGEM_VOLTOU), `${mensagemId}:0`)
  await escrita.marcarProcessada(tx, mensagemId)
  deps.logger.info({ conversa_id: ctx.conversaId, motivo: sair ? 'saiu_das_campanhas' : 'voltou_as_campanhas' }, 'consentimento do cliente')
  return true
}

function estaDesistindo({ evento, estado }: EntradaTurno): boolean {
  if (evento.botaoId === BOTAO_CANCELAR) return true
  return estado.etapa === 'confirmar' && evento.tipo === 'texto' && respostaSimNao(evento.texto) === 'nao'
}

/** Ajusta o carrinho ao saldo e pergunta ao cliente se serve assim. */
async function perguntarSaldo(
  tx: PoolClient,
  ctx: ContextoTurno,
  estado: EstadoFluxo,
  corte: CorteDeSaldo,
  mensagemId: string,
): Promise<void> {
  await escrita.salvarContexto(tx, ctx.conversaId, estadoComSaldo(estado, corte.carrinho))
  await enfileirar(tx, ctx, perguntaDoSaldo(ctx.entrada.cardapio, corte), `${mensagemId}:0`)
  await escrita.marcarProcessada(tx, mensagemId)
}

/** Texto na espera da data da encomenda que o leitor determinístico não lê (sem data ou sem hora). */
function elegivelParaDataLlm(etapa: string, entrada: EntradaTurno): boolean {
  const { evento, estado, agora } = entrada
  if (etapa !== 'confirmar' || estado.aguardando !== 'encomenda_data') return false
  if (evento.tipo !== 'texto' || !evento.texto) return false
  const leitura = lerQuando(evento.texto, agora)
  return !leitura.ok && leitura.motivo !== 'invalida'
}

/** Texto livre na etapa `confirmar`, fora de sub-passo, que a lista fechada (respostaSimNao) não reconhece. */
function elegivelParaConfirmacaoLlm(etapa: string, entrada: EntradaTurno): boolean {
  const { evento, estado } = entrada
  if (etapa !== 'confirmar' || estado.aguardando !== null) return false
  if (evento.tipo !== 'texto' || !evento.texto) return false
  return respostaSimNao(evento.texto) === null
}

/**
 * Interpreta a resposta de confirmação pela LLM. Devolve a entrada a usar no node (clique equivalente de
 * Confirmar ou Cancelar, ou a própria entrada, que repete a pergunta) ou 'tratado' quando já respondeu
 * (alterar/duvida). `alterar` e `duvida` usam o harness: o texto vale, o handoff vale, e o rascunho de
 * pedido é ignorado (o carrinho só muda pelos botões). A confirmação é repetida no fim da resposta.
 */
async function interpretarConfirmacao(
  deps: DepsMotor,
  llm: LlmMotor,
  tx: PoolClient,
  ctx: ContextoTurno,
  mensagemId: string,
): Promise<EntradaTurno | 'tratado'> {
  const { entrada } = ctx
  const resumo = resumoCarrinho(entrada.cardapio, entrada.estado.carrinho)
  const intencao = await classificarConfirmacao(llm, {
    lojaId: ctx.lojaId,
    textoCliente: entrada.evento.texto ?? '',
    resumoPedido: resumo.texto,
  })
  const clique = (botaoId: string): EntradaTurno => ({ ...entrada, evento: { tipo: 'botao', texto: null, botaoId } })
  if (intencao === 'confirmar') return clique(BOTAO_CONFIRMAR)
  if (intencao === 'cancelar') return clique(BOTAO_CANCELAR)
  if (intencao !== 'alterar' && intencao !== 'duvida') return entrada

  let resultado: ResultadoHarness | null = null
  try {
    resultado = await consultarHarness(
      llm,
      { lojaId: ctx.lojaId, clienteId: ctx.clienteId, conversaId: ctx.conversaId, mensagemId },
      entrada,
    )
  } catch (erro) {
    deps.logger.warn({ conversa_id: ctx.conversaId, err: erro }, 'harness da confirmação falhou: repetindo a pergunta')
  }
  if (!resultado || resultado.tipo !== 'resposta') return entrada

  const { eventos, mensagens } = resultado.resposta
  const handoff = eventos.some((e) => e.tipo === 'escalar_humano')
  if (handoff) await passarParaHumano(tx, ctx)
  const todas: MensagemProposta[] = [...mensagens]
  if (!handoff) {
    todas.push(
      botoes(`${resumo.texto}\n\nPosso confirmar o pedido?`, [
        { id: BOTAO_CONFIRMAR, rotulo: 'Confirmar' },
        { id: BOTAO_MAIS, rotulo: 'Adicionar mais' },
        { id: BOTAO_CANCELAR, rotulo: 'Cancelar' },
      ]),
    )
  }
  for (let i = 0; i < todas.length; i++) await enfileirar(tx, ctx, todas[i]!, `${mensagemId}:${i}`)
  await escrita.marcarProcessada(tx, mensagemId)
  deps.logger.info(
    { conversa_id: ctx.conversaId, desfecho: `confirmacao_${intencao}`, respostas: todas.length },
    'turno processado pelo harness (confirmação)',
  )
  return 'tratado'
}

const ROTULO_PAGAMENTO: Record<string, string> = {
  [BOTAO_PAG_PIX]: 'Pix',
  [BOTAO_PAG_DINHEIRO]: 'dinheiro',
  [BOTAO_PAG_CARTAO]: 'cartão na entrega',
}

/**
 * Escolha de opção pela LLM num passo de lista. Devolve a entrada com o clique equivalente, a entrada
 * original (sem escolha: o node repete a pergunta) ou 'tratado'. O pagamento cria o pedido e não tem
 * volta: a LLM nunca o escolhe sozinha. A resposta mostra os botões de pagamento e espera o toque.
 */
async function interpretarOpcao(
  llm: LlmMotor,
  tx: PoolClient,
  ctx: ContextoTurno,
  mensagemId: string,
): Promise<EntradaTurno | 'tratado'> {
  const { entrada } = ctx
  const { evento } = entrada
  const passo = passoDeLista(entrada)
  if (!passo || evento.tipo !== 'texto' || !evento.texto || /^\d+$/.test(evento.texto)) return entrada
  if (escolherNoTurno(entrada) !== null) return entrada
  const id = await classificarOpcao(llm, { lojaId: ctx.lojaId, textoCliente: evento.texto, pergunta: passo.pergunta, opcoes: passo.opcoes })
  if (!id) return entrada
  if (passo.tipo === 'pagamento') {
    await escrita.salvarContexto(tx, ctx.conversaId, entrada.estado)
    const msg = promptPagamento(entrada.pixDisponivel, sinalDaConversa(entrada), ROTULO_PAGAMENTO[id] ?? null)
    await enfileirar(tx, ctx, msg, `${mensagemId}:0`)
    await escrita.marcarProcessada(tx, mensagemId)
    return 'tratado'
  }
  return { ...entrada, evento: { tipo: 'botao', texto: null, botaoId: id } }
}

/** Handoff: conversa para `humano` e notifica o painel da loja. */
async function passarParaHumano(tx: PoolClient, ctx: ContextoTurno, motivo?: 'cliente_suspeito'): Promise<void> {
  await escrita.marcarHumano(tx, ctx.conversaId)
  await notificar(tx, {
    tipo: 'conversa.handoff',
    loja_id: ctx.lojaId,
    payload: { conversa_id: ctx.conversaId, loja_id: ctx.lojaId, status: 'humano', ...(motivo ? { motivo } : {}) },
  })
}

/**
 * Turno de texto livre pelo harness. Aplica o resultado PROPOSTO, validando e efetivando aqui:
 *  - `resposta`: persiste e enfileira as mensagens; `escalar_humano` => status humano + handoff;
 *    `rascunho_pedido` => validado contra o cardapio vivo e vira carrinho em `confirmar` (a
 *    confirmacao continua so por botao). Rascunho invalido: nada do modelo e aplicado.
 *  - `silencio`: so consome a mensagem (sem envio).
 *  - `sem_llm`/erro: devolve false e o turno segue pelo node (botoes).
 * Devolve true quando o turno foi tratado e a mensagem marcada processada.
 */
async function tentarHarness(
  deps: DepsMotor,
  llm: LlmMotor,
  tx: PoolClient,
  ctx: ContextoTurno,
  mensagemId: string,
): Promise<boolean> {
  const { entrada } = ctx
  let resultado: ResultadoHarness | null
  try {
    resultado = await consultarHarness(
      llm,
      { lojaId: ctx.lojaId, clienteId: ctx.clienteId, conversaId: ctx.conversaId, mensagemId },
      entrada,
    )
  } catch (erro) {
    deps.logger.warn({ conversa_id: ctx.conversaId, err: erro }, 'harness falhou: seguindo por botoes')
    return false
  }
  if (!resultado || resultado.tipo === 'sem_llm') return false

  if (resultado.tipo === 'silencio') {
    await escrita.marcarProcessada(tx, mensagemId)
    deps.logger.info({ conversa_id: ctx.conversaId, desfecho: 'silencio' }, 'turno processado pelo harness')
    return true
  }

  const { eventos, mensagens } = resultado.resposta
  const handoff = eventos.some((e) => e.tipo === 'escalar_humano')
  const extras: MensagemProposta[] = []
  let estado: EstadoFluxo | null = null
  if (!handoff) {
    const rascunho = eventos.find((e) => e.tipo === 'rascunho_pedido')
    if (rascunho) {
      const linhas = validarRascunho(entrada.cardapio, rascunho.dados)
      const carrinho = linhas ? [...entrada.estado.carrinho, ...linhas] : null
      if (!carrinho || carrinho.length > 50) return false
      const corte = cortarAoSaldo(entrada.cardapio, carrinho)
      estado = {
        ...entrada.estado, etapa: 'confirmar', carrinho: corte.carrinho, item_id: null, grupos_pendentes: [],
        opcoes_grupo: [], opcoes_ids: [], apresentados: [], falhas: 0,
      }
      extras.push(
        corte.faltas.length > 0 ? perguntaDoSaldo(entrada.cardapio, corte) : botoes(`${resumoCarrinho(entrada.cardapio, carrinho).texto}\n\nPosso confirmar o pedido?`, [
          { id: BOTAO_CONFIRMAR, rotulo: 'Confirmar' },
          { id: BOTAO_MAIS, rotulo: 'Adicionar mais' },
          { id: BOTAO_CANCELAR, rotulo: 'Cancelar' },
        ]),
      )
    }
  }

  // Resposta do harness à 1ª mensagem: a conversa sai da saudação, senão a próxima mensagem repete o menu.
  if (!estado && !handoff && entrada.estado.etapa === 'saudacao') {
    estado = { ...entrada.estado, etapa: 'pedir_categoria', apresentados: [], falhas: 0 }
  }
  if (estado) await escrita.salvarContexto(tx, ctx.conversaId, estado)
  if (handoff) await passarParaHumano(tx, ctx)

  const todas = [...mensagens, ...extras]
  for (let i = 0; i < todas.length; i++) await enfileirar(tx, ctx, todas[i]!, `${mensagemId}:${i}`)
  await escrita.marcarProcessada(tx, mensagemId)
  deps.logger.info(
    {
      conversa_id: ctx.conversaId, desfecho: resultado.desfecho, passos: resultado.metricas.passos,
      custo_centavos: resultado.metricas.custoCentavos, respostas: todas.length,
    },
    'turno processado pelo harness',
  )
  return true
}

/** Registra a mensagem de saida no log da conversa e enfileira na outbox (texto/interativo). */
async function enfileirar(tx: PoolClient, ctx: ContextoTurno, msg: MensagemProposta, dedupe: string): Promise<void> {
  const tipo = msg.tipo === 'interativo' ? 'interativo' : 'texto'
  const conteudo = msg.tipo === 'template' ? msg.template : msg.texto
  await escrita.inserirMensagemSaida(tx, { lojaId: ctx.lojaId, conversaId: ctx.conversaId, tipo, conteudo })
  await escrita.enfileirarEnvio(tx, {
    lojaId: ctx.lojaId,
    numeroId: ctx.numeroId,
    clienteId: ctx.clienteId,
    destinatarioHash: ctx.destinatarioHash,
    conversaId: ctx.conversaId,
    payload: msg,
    dedupeChave: dedupe,
  })
}

/** Drena o inbound: processa ate `max` mensagens ou ate nao haver mais pendentes. */
export async function drenarInbound(deps: DepsMotor, max = 50): Promise<{ processadas: number; suprimidas: number }> {
  const falharam = new Set<string>()
  let processadas = 0
  let suprimidas = 0
  for (let i = 0; i < max; i++) {
    const desfecho = await processarProximaMensagem(deps, falharam)
    if (desfecho === 'vazio') break
    if (desfecho === 'processada') processadas += 1
    else if (desfecho === 'suprimida') suprimidas += 1
  }
  return { processadas, suprimidas }
}
