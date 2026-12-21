// Regra do módulo. Sem acesso HTTP aqui; erros de domínio via shared/http_errors.
//
// Fluxo de segredo: a chave Pix em claro existe SÓ dentro destas funções, o tempo mínimo para
// ser cifrada (no cadastro) ou para montar o BR Code (na cobrança). Nunca é devolvida, logada
// nem persistida em claro. Em repouso só ficam `chave_hash` (sha256) e `chave_cifrada` (cifra).
import { comTransacao, ErroBanco, type Executor, type Pool } from '@whaviso/shared/db'
import { gerarPayloadPixCopiaCola } from '@whaviso/shared/pix'
import { resolverTaxaIntermediacao } from '@whaviso/shared/taxas'
import type {
  ConciliarEntrada,
  CriarCobrancaEntrada,
  LojaPixEntrada,
  LojaPixEstado,
  PagamentosFiltro,
  PagamentoSaida,
} from '@whaviso/shared/contracts'
import { Conflito, NaoEncontrado, naoAutorizado, regraNegocio } from '../../shared/http_errors'
import { sha256Hex } from '../../shared/tokens'
import { comporCobranca } from './composicao'
import { valorDaCobranca } from './sinal'
import type { Cripto } from './cripto'
import { erroPspNaoIntegrado, type ClientePagamento } from './psp_cliente'
import * as repo from './repo'
import type {
  CredencialPspStatus, PagamentoConfigDTO, PagamentoConfigPatch, SubcontaStatus,
} from './schemas'
import { candidatoTxid, MAX_TENTATIVAS_TXID } from './txid'

const CONFIG_PAGAMENTO_PADRAO: PagamentoConfigDTO = {
  pix_modo: 'chave_propria',
  encargo_modo: 'absorve',
  cartao_habilitado: false,
  atualizado_em: null,
}

function isoData(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : String(v)
}

export interface DepsPagamentos {
  cripto: Cripto
  /** PSP do pagamento intermediado; null = nao integrado (caminho intermediado responde 501). */
  clientePsp?: ClientePagamento | null
}

/** Set/rotate da chave Pix da loja. Cifra a chave, guarda hash + últimos 4; devolve só metadado. */
export async function definirPix(
  exec: Executor,
  deps: DepsPagamentos,
  lojaId: string,
  entrada: LojaPixEntrada,
): Promise<LojaPixEstado> {
  const chave = entrada.chave.trim()
  const chaveCifrada = deps.cripto.cifrar(chave)
  const chaveHash = sha256Hex(chave)
  const ultimos4 = chave.slice(-4)
  // A chave (claro) sai de escopo aqui; só a cifra e o hash seguem adiante.
  return repo.upsertPix(exec, {
    lojaId,
    tipo: entrada.tipo,
    chaveHash,
    chaveCifrada,
    ultimos4,
    titular: entrada.titular.trim(),
    cidade: entrada.cidade?.trim() ?? null,
  })
}

/**
 * Remove a chave Pix da loja (muda o estado, não apaga a linha). Sem chave ativa devolve erro claro,
 * para o dono não achar que removeu algo que já não existia.
 */
export async function removerPix(exec: Executor, lojaId: string, userId: string): Promise<void> {
  const removeu = await repo.removerPix(exec, lojaId, userId)
  if (!removeu) throw regraNegocio('pix_nao_configurado', 'A loja não tem chave Pix para remover')
}

/** Estado (metadado) da chave Pix da loja, ou null se ainda não cadastrada ou removida. */
export async function estadoPix(exec: Executor, lojaId: string): Promise<LojaPixEstado | null> {
  return repo.buscarPixEstado(exec, lojaId)
}

/**
 * Cria a cobrança Pix de um pedido: valida o pedido (da loja, com total > 0), reusa uma pendente
 * ativa (idempotência), decifra a chave só em memória, gera o BR Code e grava `pagamentos`.
 * Tudo numa transação que trava o pedido (`for update`) para serializar criadores concorrentes.
 */
export async function criarCobranca(
  pool: Pool,
  deps: DepsPagamentos,
  lojaId: string,
  pedidoId: string,
  entrada: CriarCobrancaEntrada,
  contaId?: string,
): Promise<PagamentoSaida> {
  // Loja em Pix intermediado: o Pix do sinal sai pelo Asaas, não da chave própria. Gerar o de chave própria
  // deixava uma cobrança manual pendente que travava a cobrança do Asaas (patricia-r8v-07).
  if (contaId) {
    const cfg = await repo.obterPagamentoConfig(pool, lojaId)
    if (cfg?.pix_modo === 'intermediado') {
      return criarCobrancaIntermediada(pool, deps, lojaId, contaId, pedidoId, 'pix', entrada.modo)
    }
  }
  return comTransacao(pool, async (client) => {
    const pedido = await repo.buscarPedido(client, pedidoId, lojaId, true)
    if (!pedido) throw new NaoEncontrado('Pedido não encontrado')
    // Nao faz sentido cobrar pedido que ainda nao entrou no fluxo (rascunho) ou que saiu dele
    // por problema ou cancelamento. Barra a geracao de um Pix para esses estados.
    if (pedido.status === 'rascunho' || pedido.status === 'problema' || pedido.status === 'cancelado') {
      throw regraNegocio('pedido_status_invalido', 'Pedido neste status não pode ser cobrado')
    }
    if (pedido.total_centavos <= 0) {
      throw regraNegocio('pedido_sem_total', 'Pedido sem valor a cobrar')
    }

    // Valor da cobrança: o sinal (encomenda de loja que pede sinal) ou o que falta do total.
    const { valor } = valorDaCobranca({
      totalCentavos: pedido.total_centavos,
      sinalRegistradoCentavos: pedido.sinal_centavos,
      pagoOnlineCentavos: await repo.somaPagaDoPedido(client, pedidoId, lojaId),
      encomenda: pedido.encomenda,
      percentualSinal: pedido.encomenda ? await repo.lerSinalPercentual(client, lojaId) : null,
      modo: entrada.modo,
    })
    if (valor <= 0) throw regraNegocio('pedido_ja_pago', 'Este pedido já está pago. Não há nada a cobrar.')

    // Idempotência: já existe cobrança pendente e não vencida do mesmo valor -> reusa (não duplica).
    // Valor diferente (o dono trocou entre sinal e total): cancela a antiga e gera a nova.
    const pendente = await repo.buscarPendenteAtiva(client, pedidoId, lojaId)
    if (pendente) {
      if (pendente.valor_centavos === valor) return pendente
      await repo.cancelar(client, pendente.id, lojaId)
    }

    const chave = await repo.lerChaveParaBrCode(client, lojaId)
    if (!chave) throw regraNegocio('pix_nao_configurado', 'A loja ainda não cadastrou a chave Pix')

    const chaveClara = deps.cripto.decifrar(chave.chaveCifrada)
    const expiraEm = new Date(Date.now() + entrada.expira_em_minutos * 60_000).toISOString()

    // txid determinístico a partir do código do pedido; sufixo só em colisão do unique.
    for (let tentativa = 0; tentativa < MAX_TENTATIVAS_TXID; tentativa++) {
      const txid = candidatoTxid(pedido.codigo, tentativa)
      // Um insert que bate no unique aborta a transação inteira. Por isso olha antes: o pedido que
      // ganha uma segunda cobrança (sinal e depois o restante) já tem o txid base em uso.
      if (await repo.txidEmUso(client, lojaId, txid)) continue
      const brCode = gerarPayloadPixCopiaCola({
        chave: chaveClara,
        tipo: chave.tipo,
        nomeTitular: chave.titular,
        cidade: chave.cidade,
        valorCentavos: valor,
        identificador: txid,
      })
      try {
        return await repo.inserirCobranca(client, {
          lojaId,
          pedidoId,
          valorCentavos: valor,
          txid,
          brCode,
          expiraEm,
        })
      } catch (err) {
        // Colisão do unique (loja_id, txid): tenta o próximo sufixo. Qualquer outro erro sobe.
        if (err instanceof ErroBanco && err.tipo === 'unique') continue
        throw err
      }
    }
    throw new Conflito('Não foi possível gerar um txid único para a cobrança', 'txid_esgotado')
  })
}

/** Detalhe de uma cobrança da loja ativa; expira preguiçosamente antes de ler. 404 fora do escopo. */
export async function detalhar(
  pool: Pool,
  lojaId: string,
  id: string,
): Promise<PagamentoSaida> {
  await repo.expirarVencidas(pool, lojaId)
  const pag = await repo.buscarPagamento(pool, id, lojaId)
  if (!pag) throw new NaoEncontrado('Cobrança não encontrada')
  return pag
}

/** Lista as cobranças da loja (expira vencidas antes, para o painel refletir o status real). */
export async function listar(
  pool: Pool,
  lojaId: string,
  filtro: PagamentosFiltro,
): Promise<PagamentoSaida[]> {
  await repo.expirarVencidas(pool, lojaId)
  return repo.listar(pool, lojaId, filtro)
}

/**
 * Conciliação manual (marca pago). Idempotente: conciliar de novo um já pago é no-op. Expira
 * vencidas antes, então uma pendente já vencida vira `expirado` e NÃO pode ser paga. Transições
 * válidas: pendente -> pago; nada sai de pago/expirado/cancelado.
 */
export async function conciliar(
  pool: Pool,
  lojaId: string,
  id: string,
  entrada: ConciliarEntrada,
): Promise<PagamentoSaida> {
  await repo.expirarVencidas(pool, lojaId)
  const atual = await repo.buscarPagamento(pool, id, lojaId)
  if (!atual) throw new NaoEncontrado('Cobrança não encontrada')
  if (atual.status === 'pago') return atual // idempotente
  if (atual.status !== 'pendente') {
    throw new Conflito(`Cobrança ${atual.status} não pode ser conciliada`, 'transicao_invalida')
  }
  const pagoEm = entrada.pago_em ?? new Date().toISOString()
  // `pago_em` e um instante absoluto (ISO com offset): comparar com agora independe do fuso.
  // Um carimbo no futuro nao faz sentido para "quando foi pago".
  if (new Date(pagoEm).getTime() > Date.now()) {
    throw regraNegocio('pago_em_futuro', 'A data do pagamento não pode estar no futuro')
  }
  const pago = await comTransacao(pool, async (tx) => {
    const marcado = await repo.marcarPago(tx, id, lojaId, pagoEm)
    // Encomenda: o Pix pago vira sinal recebido. Só na transição, então não conta duas vezes.
    if (marcado) await repo.somarAoSinalDaEncomenda(tx, marcado.pedido_id, lojaId, marcado.id)
    return marcado
  })
  if (!pago) {
    // Corrida rara: outra requisição mudou o estado entre a leitura e o update.
    const depois = await repo.buscarPagamento(pool, id, lojaId)
    if (depois?.status === 'pago') return depois
    throw new Conflito('Cobrança mudou de estado; tente de novo', 'transicao_invalida')
  }
  return pago
}

/**
 * Cancela uma cobrança pendente. Idempotente: cancelar de novo é no-op. Nada sai de pago (409);
 * uma expirada também não é cancelável (estado terminal).
 */
export async function cancelar(pool: Pool, lojaId: string, id: string): Promise<PagamentoSaida> {
  await repo.expirarVencidas(pool, lojaId)
  const atual = await repo.buscarPagamento(pool, id, lojaId)
  if (!atual) throw new NaoEncontrado('Cobrança não encontrada')
  if (atual.status === 'cancelado') return atual // idempotente
  if (atual.status !== 'pendente') {
    throw new Conflito(`Cobrança ${atual.status} não pode ser cancelada`, 'transicao_invalida')
  }
  const cancelada = await repo.cancelar(pool, id, lojaId)
  if (!cancelada) {
    const depois = await repo.buscarPagamento(pool, id, lojaId)
    if (depois?.status === 'cancelado') return depois
    throw new Conflito('Cobrança mudou de estado; tente de novo', 'transicao_invalida')
  }
  return cancelada
}

// ---- Config de pagamento da loja (modo do Pix + quem paga a taxa) ----------------------------

/** Config atual da loja; devolve o default (Pix chave propria, loja absorve, sem cartao) se nao salva. */
export async function obterConfigPagamento(exec: Executor, lojaId: string): Promise<PagamentoConfigDTO> {
  const l = await repo.obterPagamentoConfig(exec, lojaId)
  if (!l) return CONFIG_PAGAMENTO_PADRAO
  return {
    pix_modo: l.pix_modo,
    encargo_modo: l.encargo_modo,
    cartao_habilitado: l.cartao_habilitado,
    atualizado_em: isoData(l.atualizado_em),
  }
}

/** Salva (upsert parcial) a config de pagamento da loja. */
export async function definirConfigPagamento(
  exec: Executor,
  lojaId: string,
  patch: PagamentoConfigPatch,
): Promise<PagamentoConfigDTO> {
  const l = await repo.upsertPagamentoConfig(exec, lojaId, {
    pixModo: patch.pix_modo ?? null,
    encargoModo: patch.encargo_modo ?? null,
    cartaoHabilitado: patch.cartao_habilitado ?? null,
  })
  return {
    pix_modo: l.pix_modo,
    encargo_modo: l.encargo_modo,
    cartao_habilitado: l.cartao_habilitado,
    atualizado_em: isoData(l.atualizado_em),
  }
}

// ---- PSP: credencial (operador), subconta (loja), cobranca intermediada e webhook -----------

const PROVIDER_PSP = 'asaas'

/** Set/rotate da credencial do PSP (cifra em repouso; a chave em claro nunca volta nem e logada). */
export async function definirCredencialPsp(
  exec: Executor,
  deps: DepsPagamentos,
  chave: string,
): Promise<CredencialPspStatus> {
  const cifrada = deps.cripto.cifrar(chave)
  const { atualizado_em } = await repo.upsertCredencialPsp(exec, PROVIDER_PSP, cifrada)
  return { configurada: true, atualizado_em }
}

/** Metadado da credencial do PSP (nunca a chave). */
export async function statusCredencialPsp(exec: Executor): Promise<CredencialPspStatus> {
  return repo.statusCredencialPsp(exec, PROVIDER_PSP)
}

/**
 * Inicia o onboarding da subconta (recebedor) da loja no PSP. Sem PSP integrado, cria/retorna uma
 * subconta 'pendente'. Com o cliente real, aqui se chamaria o PSP para criar o recebedor e guardar
 * a referencia; a aprovacao (KYC) vem do PSP (onboarding/webhook), nunca e assumida pelo whaviso.
 */
export async function iniciarSubconta(exec: Executor, lojaId: string): Promise<SubcontaStatus> {
  const existente = await repo.obterSubconta(exec, lojaId, PROVIDER_PSP)
  if (existente) return existente
  return repo.upsertSubconta(exec, lojaId, PROVIDER_PSP, { subcontaRef: null, statusKyc: 'pendente' })
}

/** Status da subconta da loja, ou null se o onboarding ainda nao comecou. */
export async function obterSubconta(exec: Executor, lojaId: string): Promise<SubcontaStatus | null> {
  return repo.obterSubconta(exec, lojaId, PROVIDER_PSP)
}

/**
 * Provisiona (operador) a credencial de recebimento da subconta da loja: a API key da subconta no
 * Asaas (cifrada em repouso) e o cliente 'Consumidor final' (customer_ref). No onboarding manual dos
 * primeiros clientes, a subconta e criada no painel do Asaas e o operador cola aqui a chave + o
 * customer; marcar 'aprovada' libera o caminho intermediado. A API key em claro nunca volta nem e logada.
 */
export async function definirSubconta(
  exec: Executor,
  deps: DepsPagamentos,
  lojaId: string,
  entrada: { apiKey: string; customerRef: string; subcontaRef?: string | null; statusKyc?: 'pendente' | 'aprovada' | 'recusada' },
): Promise<SubcontaStatus> {
  const apiKeyCifrada = deps.cripto.cifrar(entrada.apiKey)
  return repo.upsertSubconta(exec, lojaId, PROVIDER_PSP, {
    subcontaRef: entrada.subcontaRef ?? null,
    statusKyc: entrada.statusKyc ?? 'aprovada',
    apiKeyCifrada,
    customerRef: entrada.customerRef,
  })
}

/**
 * Cria a cobranca INTERMEDIADA (via PSP) de um pedido. Exige: config coerente (Pix intermediado, ou
 * cartao habilitado), PSP integrado (senao 501), subconta aprovada e credencial presente. Resolve a
 * taxa do whaviso, compoe o valor por absorve/repassa, chama o PSP com split e persiste a cobranca.
 */
export async function criarCobrancaIntermediada(
  pool: Pool,
  deps: DepsPagamentos,
  lojaId: string,
  contaId: string,
  pedidoId: string,
  meio: 'pix' | 'cartao',
  modo: 'automatico' | 'total' = 'automatico',
): Promise<PagamentoSaida> {
  const cfg = await repo.obterPagamentoConfig(pool, lojaId)
  const pixModo = cfg?.pix_modo ?? 'chave_propria'
  const encargoModo = cfg?.encargo_modo ?? 'absorve'
  const cartaoHabilitado = cfg?.cartao_habilitado ?? false

  if (meio === 'pix' && pixModo !== 'intermediado') {
    throw regraNegocio('pix_nao_intermediado', 'A loja não está em Pix intermediado')
  }
  if (meio === 'cartao' && !cartaoHabilitado) {
    throw regraNegocio('cartao_desabilitado', 'Cartão não está habilitado para esta loja')
  }

  // Sem PSP integrado (sem as chaves do Asaas), o caminho intermediado nao esta disponivel (501).
  if (!deps.clientePsp) throw erroPspNaoIntegrado()

  // Modelo B: a cobranca e criada autenticando como a SUBCONTA da loja; precisamos da API key dela
  // (cifrada) e do cliente ('Consumidor final') que o Asaas exige como pagador.
  const subconta = await repo.lerSubcontaParaCobranca(pool, lojaId, PROVIDER_PSP)
  if (!subconta || subconta.statusKyc !== 'aprovada') {
    throw regraNegocio('subconta_nao_aprovada', 'A subconta de recebimento da loja ainda não está aprovada')
  }
  if (!subconta.customerRef) {
    throw regraNegocio('subconta_sem_cliente', 'A subconta da loja não tem cliente de cobrança configurado')
  }
  // Captura em locais ANTES da transacao: o narrowing do guard nao atravessa o closure async abaixo.
  const customerRef = subconta.customerRef
  const apiKeySubconta = deps.cripto.decifrar(subconta.apiKeyCifrada) // em memoria, nao logada

  return comTransacao(pool, async (client) => {
    const pedido = await repo.buscarPedido(client, pedidoId, lojaId, true)
    if (!pedido) throw new NaoEncontrado('Pedido não encontrado')
    if (pedido.status === 'rascunho' || pedido.status === 'problema' || pedido.status === 'cancelado') {
      throw regraNegocio('pedido_status_invalido', 'Pedido neste status não pode ser cobrado')
    }
    if (pedido.total_centavos <= 0) throw regraNegocio('pedido_sem_total', 'Pedido sem valor a cobrar')

    // Mesmo cálculo do Pix com chave própria: encomenda de loja que pede sinal cobra o sinal; o resto
    // (pedido comum, loja sem sinal, sinal já pago) cobra o que falta do total.
    const { valor: baseCentavos } = valorDaCobranca({
      totalCentavos: pedido.total_centavos,
      sinalRegistradoCentavos: pedido.sinal_centavos,
      pagoOnlineCentavos: await repo.somaPagaDoPedido(client, pedidoId, lojaId),
      encomenda: pedido.encomenda,
      percentualSinal: pedido.encomenda ? await repo.lerSinalPercentual(client, lojaId) : null,
      modo,
    })
    if (baseCentavos <= 0) throw regraNegocio('pedido_ja_pago', 'Este pedido já está pago. Não há nada a cobrar.')

    const taxa = await resolverTaxaIntermediacao(client, contaId)
    // Em 'absorve' a taxa sai do repasse do restaurante: barra taxa >= valor cobrado (repasse nunca <= 0).
    if (encargoModo === 'absorve' && taxa >= baseCentavos) {
      throw regraNegocio('taxa_excede_total', 'A taxa de intermediação é maior ou igual ao total do pedido')
    }
    const comp = comporCobranca(baseCentavos, taxa, encargoModo)

    // Idempotência: reusa a pendente do mesmo valor; se o valor mudou (o sinal entrou), cancela e gera a nova.
    const pendente = await repo.buscarPendenteAtiva(client, pedidoId, lojaId)
    if (pendente) {
      if (pendente.valor_centavos === comp.valorCobradoCentavos) return pendente
      await repo.cancelar(client, pendente.id, lojaId)
    }

    const cobranca = await deps.clientePsp!.criarCobranca(
      { chave: apiKeySubconta },
      {
        meio,
        valorCobradoCentavos: comp.valorCobradoCentavos,
        encargoWhavisoCentavos: comp.encargoWhavisoCentavos,
        customerRef,
        referencia: pedido.codigo,
      },
    )

    try {
      return await repo.inserirCobrancaIntermediada(client, {
        lojaId,
        pedidoId,
        valorCobradoCentavos: comp.valorCobradoCentavos,
        encargoCentavos: comp.encargoWhavisoCentavos,
        valorPedidoCentavos: baseCentavos,
        meio,
        chargeRef: cobranca.chargeRef,
        payload: cobranca.payload,
        expiraEm: null,
      })
    } catch (err) {
      // Mesmo charge_ref ja persistido (retry): reusa em vez de duplicar.
      if (err instanceof ErroBanco && err.tipo === 'unique') {
        const existente = await repo.buscarPorCharge(client, PROVIDER_PSP, cobranca.chargeRef)
        if (existente) return existente
      }
      throw err
    }
  })
}

/**
 * Processa um webhook do PSP: valida o TOKEN (`asaas-access-token`) via o cliente (comparado em tempo
 * constante com o `ASAAS_WEBHOOK_TOKEN` configurado) e, se o evento for de pagamento, concilia a
 * cobranca por (provider, charge_ref) de forma idempotente. Token invalido => 401 e nada e conciliado.
 * Charge desconhecida => no-op (ok). A validacao e em memoria, sem decifra de credencial (resiste a flood).
 */
export async function processarWebhookPsp(
  pool: Pool,
  deps: DepsPagamentos,
  tokenRecebido: string | undefined,
  corpoBruto: string,
): Promise<void> {
  if (!deps.clientePsp) throw erroPspNaoIntegrado()

  const evento = deps.clientePsp.interpretarWebhook(tokenRecebido, corpoBruto)
  if (!evento) throw naoAutorizado('Token de webhook inválido')

  if (evento.pago && evento.chargeRef) {
    // Idempotente: so afeta linha pendente; repeticao do mesmo evento e no-op.
    const chargeRef = evento.chargeRef
    await comTransacao(pool, async (tx) => {
      const pago = await repo.marcarPagoPorCharge(tx, PROVIDER_PSP, chargeRef, evento.taxaPspCentavos)
      if (pago) await repo.somarAoSinalDaEncomenda(tx, pago.pedido_id, pago.loja_id, pago.id)
    })
  }
}
