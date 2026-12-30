// Regra do modulo pedidos. Sem HTTP aqui; erros de dominio via shared/http_errors.
// Nenhum dado pessoal (nome, telefone, endereco) vai para log, evento ou auditoria.
import { avaliarQuando, MAX_DIAS_ENCOMENDA } from '@whaviso/shared/encomenda'
import { z } from 'zod'
import { comTransacao, notificar, ErroBanco, type Executor, type Pool, type PoolClient } from '@whaviso/shared/db'
import { hojeSp } from '@whaviso/shared/datas'
import type { StatusPedido } from '@whaviso/shared/contracts'
import type { Cifra } from '@whaviso/shared/cifra'
import type { ClienteMapas } from '@whaviso/shared/clientes'
import { HttpError, conflito, naoEncontrado, regraNegocio } from '../../shared/http_errors'
import { exigirLojaNoAr } from '../../shared/loja_no_ar'
import { pedidoForaDaArea, zonasAtivasDaLoja } from '../../shared/area_entrega'
import { zonaDoEndereco } from '../../shared/area_entrega/casamento'
import { coordenadaDaZona } from '../../shared/area_entrega/coordenadas'
import { carregarDetalhe } from './detalhe'
import { desfazEntrega, saiDeProblema, destinosDoPedido, exigeMotoboy, motivoObrigatorio, permiteCancelarLinha, podeTransicionar, temEntregador } from './estados'
import { comandaEscpos, comandaHtml, comandaTexto } from './impressao'
import { montarLinha, montarPedido, type LinhaEntrada, type LinhaMontada } from './montador'
import * as repo from './repo'
import * as escrita from './repo_escrita'
import type {
  ColunaKanban, EncomendasQuery, KanbanQuery, PedidoCriarManualEntrada, PedidoEncomendasSaida, PedidoSinalEntrada, PedidoDetalheSaida, PedidoImpressaoSaida,
  PedidoKanbanSaida, PedidoRepetirEntrada, PedidoStatusEntrada, PedidoTransicaoLoteEntrada,
  PedidoTransicaoLoteSaida,
} from './schemas'

interface PedidoParaInserir {
  clienteId: string
  enderecoId: string | null
  modalidade: PedidoCriarManualEntrada['modalidade']
  subtotal: number
  taxa: number
  total: number
  formaPagamento: PedidoDetalheSaida['forma_pagamento']
  trocoPara: number | null
  fiado: boolean
  observacao: string | null
  agendadoPara?: string | null
  sinalCentavos?: number
  sinalForma?: PedidoDetalheSaida['forma_pagamento']
  linhas: LinhaMontada[]
  evento: Record<string, unknown>
  chaveIdempotencia: string | null
}

export interface Ator {
  lojaId: string
  userId: string
  /** Tem `dados_sensiveis:revelar`: recebe o telefone completo do cliente. */
  verTelefone: boolean
}

const COLUNAS: readonly ColunaKanban[] = ['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue', 'problema', 'cancelado']
const CursorSchema = z.tuple([z.string().min(1).max(40), z.uuid()])
const TETO_TOTAL = 1_000_000_000

const codificarCursor = (ts: string, id: string): string => Buffer.from(JSON.stringify([ts, id])).toString('base64url')
function decodificarCursor(c: string): { ts: string; id: string } {
  try {
    const [ts, id] = CursorSchema.parse(JSON.parse(Buffer.from(c, 'base64url').toString('utf8')))
    if (Number.isNaN(Date.parse(ts))) throw new Error('ts')
    return { ts, id }
  } catch {
    throw new HttpError(400, 'cursor_invalido', 'Cursor inválido')
  }
}

const semMotoboyErro = (codigos: string[]) =>
  regraNegocio(
    'motoboy_obrigatorio',
    `Escolha o motoboy no Despacho antes de sair para entrega: ${codigos.join(', ')}`,
  )

const voltarDeEntregueErro = (codigos: string[]) =>
  regraNegocio(
    'confirmar_voltar_entregue',
    `O pedido ${codigos.join(', ')} já foi entregue. Voltar tira o pedido do caixa do dia e estorna o valor do acerto do motoboy. O estoque já baixado não volta. Confirme para continuar.`,
  )

/** "rua, número · bairro". O logradouro já é gravado sem o bairro (atendente e migration 0167). */
function resumoEndereco(rua: string | null, bairro: string | null): string | null {
  const r = rua?.trim() ?? ''
  if (!r) return null
  return bairro?.trim() ? `${r} · ${bairro.trim()}` : r
}

const formaObrigatoriaErro = (codigos: string[]) =>
  regraNegocio(
    'forma_pagamento_obrigatoria',
    `Escolha a forma de pagamento para entregar: ${codigos.join(', ')}`,
  )

export function criarServicoPedidos(pool: Pool, cifra: () => Cifra, mapas: ClienteMapas) {
  /** Evento de realtime: so referencia (ids + status), sem PII. Dentro da transacao (sai no COMMIT). */
  const emitir = (exec: Executor, lojaId: string, pedidoId: string, status: StatusPedido) =>
    notificar(exec, {
      tipo: 'pedido.atualizado',
      loja_id: lojaId,
      payload: { pedido_id: pedidoId, loja_id: lojaId, status },
    })

  /** Barra o aceite de pedido novo com a loja desativada, suspensa, pausada ou com a janela lotada. */
  async function exigirAceiteDaLoja(exec: Executor, lojaId: string): Promise<void> {
    await exigirLojaNoAr(exec, lojaId)
    const estado = await repo.estadoAceiteLoja(exec, lojaId)
    if (!estado) return // loja fora do escopo ja e tratada pelos demais guards
    if (estado.pausada_agora) {
      throw conflito('loja_pausada', 'A loja está pausada e não aceita novos pedidos agora')
    }
    if (estado.capacidade_por_janela !== null && estado.pedidos_na_janela >= estado.capacidade_por_janela) {
      throw conflito('capacidade_excedida', 'Capacidade de pedidos da janela atingida, tente mais tarde')
    }
  }

  /**
   * Barra a efetivacao de um pedido que excederia o saldo de algum item com contador (historia 03).
   * Agrega a quantidade pedida por item, trava as linhas de item (FOR UPDATE, ordem de id) e recusa
   * com 409 `estoque_insuficiente` listando os itens sem saldo. Itens sem controle ou com contagem
   * ilimitada (quantidade null) nao barram. Roda na transacao da criacao, sob os mesmos locks da baixa.
   */
  async function garantirEstoqueSuficiente(exec: Executor, lojaId: string, linhas: readonly LinhaMontada[]): Promise<void> {
    const pedidoPorItem = new Map<string, number>()
    const nomePorItem = new Map<string, string>()
    for (const l of linhas) {
      pedidoPorItem.set(l.item_id, (pedidoPorItem.get(l.item_id) ?? 0) + l.quantidade)
      if (!nomePorItem.has(l.item_id)) nomePorItem.set(l.item_id, l.nome_snapshot)
    }
    const saldos = await escrita.travarSaldoItens(exec, lojaId, [...pedidoPorItem.keys()])
    const semSaldo: string[] = []
    for (const s of saldos) {
      if (!s.controla_estoque || s.quantidade_disponivel == null) continue // sem controle ou ilimitado
      if (s.quantidade_disponivel < (pedidoPorItem.get(s.id) ?? 0)) semSaldo.push(nomePorItem.get(s.id) ?? s.id)
    }
    if (semSaldo.length > 0) {
      throw conflito('estoque_insuficiente', `Sem estoque suficiente para: ${[...new Set(semSaldo)].join(', ')}`)
    }
  }

  /**
   * Encomenda: o horario precisa ser futuro, ate 30 dias e respeitar a antecedencia minima da loja.
   * O sinal nunca passa do total.
   */
  async function validarEncomenda(a: Ator, agendadoPara: string | undefined, sinal: number, total: number) {
    if (sinal > total) throw regraNegocio('sinal_maior_que_total', 'O sinal não pode ser maior que o total do pedido')
    if (!agendadoPara) {
      if (sinal > 0) throw regraNegocio('sinal_sem_encomenda', 'Sinal só vale para encomenda com data de entrega')
      return
    }
    const regras = await repo.regrasEncomenda(pool, a.lojaId)
    const horas = regras.antecedencia_min_horas
    const r = avaliarQuando(new Date(agendadoPara), new Date(), horas)
    if (r.ok) return
    if (r.motivo === 'passado') throw regraNegocio('agendamento_no_passado', 'A data da encomenda precisa ser futura')
    if (r.motivo === 'distante') throw regraNegocio('agendamento_muito_distante', `Encomenda em até ${MAX_DIAS_ENCOMENDA} dias`)
    throw regraNegocio(
      'antecedencia_minima',
      `Esta loja só aceita encomenda com ${horas ?? 0} horas de antecedência. Escolha uma data mais distante.`,
    )
  }

  /**
   * Item marcado "só por encomenda" não sai em pedido para agora: o pedido precisa de data de entrega.
   * A mensagem diz quais itens são e o que o dono faz (escolher a data da encomenda).
   */
  function exigirEncomendaParaItens(
    cardapio: Awaited<ReturnType<typeof repo.lerCardapio>>,
    itemIds: readonly string[],
    agendadoPara: string | null | undefined,
  ) {
    if (agendadoPara) return
    const nomes = [...new Set(itemIds)]
      .map((id) => cardapio.itens.get(id))
      .filter((i) => i?.so_encomenda)
      .map((i) => i!.nome)
    if (nomes.length === 0) return
    throw regraNegocio(
      'item_so_encomenda',
      `${nomes.join(', ')} só sai por encomenda. Marque o pedido como encomenda e escolha a data de entrega.`,
    )
  }

  async function detalhe(a: Ator, id: string): Promise<PedidoDetalheSaida> {
    const p = await repo.obterPedido(pool, a.lojaId, id)
    if (!p) throw naoEncontrado('Pedido não encontrado')
    return carregarDetalhe(pool, cifra, a.lojaId, p, a.verTelefone)
  }

  async function criarManual(a: Ator, b: PedidoCriarManualEntrada): Promise<PedidoDetalheSaida> {
    if (b.modalidade === 'entrega' && !b.endereco_id) {
      throw regraNegocio('endereco_obrigatorio', 'Pedido de entrega exige endereço')
    }
    if (b.modalidade === 'retirada' && (b.endereco_id || b.taxa_entrega_centavos > 0)) {
      throw regraNegocio('retirada_sem_entrega', 'Retirada não tem endereço nem taxa de entrega')
    }
    // Troco so acompanha pagamento em dinheiro (o banco tambem barra via check).
    if (b.troco_para_centavos != null && b.forma_pagamento !== 'dinheiro') {
      throw regraNegocio('troco_so_dinheiro', 'Troco só se aplica a pagamento em dinheiro')
    }
    if (b.fiado && (b.forma_pagamento || b.troco_para_centavos != null)) {
      throw regraNegocio('fiado_sem_forma', 'Pedido fiado não tem forma de pagamento nem troco. A forma entra quando o cliente pagar.')
    }
    // G7: recusa aceitar pedido novo com a loja pausada ou acima da capacidade da janela.
    // Pre-checagem amigavel; o guard que garante a corrida roda sob lock dentro de inserirPedidoComRetry.
    await exigirAceiteDaLoja(pool, a.lojaId)
    if (!(await repo.clienteDaLoja(pool, a.lojaId, b.cliente_id))) throw naoEncontrado('Cliente não encontrado')
    if (b.endereco_id && !(await repo.enderecoAtivoDoCliente(pool, a.lojaId, b.cliente_id, b.endereco_id))) {
      throw naoEncontrado('Endereço não encontrado')
    }
    const cardapio = await repo.lerCardapio(pool, a.lojaId, [...new Set(b.itens.map((i) => i.item_id))])
    // Preco e nome vem SO do cardapio lido agora (snapshot); o corpo nao tem preco.
    exigirEncomendaParaItens(cardapio, b.itens.map((i) => i.item_id), b.agendado_para)
    const m = montarPedido(cardapio, b.itens, b.taxa_entrega_centavos, new Date())
    if (m.total_centavos > TETO_TOTAL) throw regraNegocio('total_acima_do_teto', 'Total acima do limite')
    // Troco para menos que o total é digitação errada: o motoboy sairia sem saber quanto levar. A tela já
    // barra; a api repete a regra para o pedido não nascer errado por outro caminho.
    if (b.troco_para_centavos != null && b.troco_para_centavos < m.total_centavos) {
      throw regraNegocio('troco_menor_que_total', 'O valor do troco precisa ser maior ou igual ao total do pedido. Corrija o valor ou deixe vazio.')
    }

    await validarEncomenda(a, b.agendado_para, b.sinal_centavos ?? 0, m.total_centavos)
    const id = await inserirPedidoComRetry(a, {
      clienteId: b.cliente_id, enderecoId: b.endereco_id ?? null, modalidade: b.modalidade,
      subtotal: m.subtotal_centavos, taxa: m.taxa_entrega_centavos, total: m.total_centavos,
      formaPagamento: b.forma_pagamento ?? null, trocoPara: b.troco_para_centavos ?? null, fiado: b.fiado === true,
      observacao: b.observacao ?? null, linhas: m.linhas,
      agendadoPara: b.agendado_para ? new Date(b.agendado_para).toISOString() : null,
      sinalCentavos: b.sinal_centavos ?? 0,
      sinalForma: b.sinal_centavos ? (b.sinal_forma ?? 'dinheiro') : null,
      evento: { user_id: a.userId, origem: 'manual', modalidade: b.modalidade, total_centavos: m.total_centavos },
      chaveIdempotencia: b.chave_idempotencia ?? null,
    })
    return detalhe(a, id)
  }

  /**
   * Insere pedido + itens + opcoes numa transacao. Retry quando:
   *  - a sequencia diaria do codigo colide (outro pedido pegou o mesmo numero), ou
   *  - duas efetivacoes concorrentes dao deadlock (40P01) ao travar itens/insumos compartilhados.
   * Idempotente: com chave, o reenvio devolve o pedido original sem reprocessar itens, evento nem a
   * baixa de estoque (o trigger 0055 so dispara na unica linha que existe).
   */
  async function inserirPedidoComRetry(a: Ator, p: PedidoParaInserir): Promise<string> {
    const dia = hojeSp().slice(2).replace(/-/g, '')
    // Endereco sem lat/lng (pedido a mao) em loja com zona por raio ou poligono: acha o ponto ANTES da
    // transacao (chamada de rede), para a zona e o valor do motoboy casarem como no pedido do WhatsApp.
    const pre = p.modalidade === 'entrega' && p.enderecoId
      ? await escrita.localDoEndereco(pool, a.lojaId, p.enderecoId)
      : null
    const ponto = pre ? await coordenadaDaZona(pool, mapas, a.lojaId, pre, p.enderecoId) : null
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      try {
        return await comTransacao(pool, async (tx: PoolClient) => {
          // Idempotencia: se esta chave ja criou um pedido, devolve o mesmo (sem guards, codigo,
          // itens, evento ou baixa). Fecha o reenvio/duplo-clique APOS um sucesso ja commitado.
          if (p.chaveIdempotencia) {
            const existente = await escrita.pedidoPorChave(tx, a.lojaId, p.chaveIdempotencia)
            if (existente) return existente.id
          }
          // G7 autoritativo: serializa o aceite por loja e reconfere pausa/capacidade DENTRO da tx,
          // senao duas criacoes concorrentes passam a pre-checagem e estouram a capacidade da janela.
          await repo.travarAceiteLoja(tx, a.lojaId)
          await exigirAceiteDaLoja(tx, a.lojaId)
          const codigo = await escrita.proximoCodigo(tx, a.lojaId, dia)
          // Pedido de entrega casa a zona pelo endereco, como o pedido que chega pelo WhatsApp:
          // e a zona que paga o motoboy (valor_motoboy) e tira o pedido de "sem zona" na tela.
          const lido = p.modalidade === 'entrega' && p.enderecoId
            ? await escrita.localDoEndereco(tx, a.lojaId, p.enderecoId)
            : null
          const local = lido ? { ...lido, lat: lido.lat ?? ponto?.lat ?? null, lng: lido.lng ?? ponto?.lng ?? null } : null
          const zona = local ? await zonaDoEndereco(tx, a.lojaId, local) : null
          const { id: pedidoId, criado } = await escrita.inserirPedido(tx, {
            lojaId: a.lojaId, clienteId: p.clienteId, enderecoId: p.enderecoId, zonaId: zona?.id ?? null,
            modalidade: p.modalidade,
            codigo, subtotal: p.subtotal, taxa: p.taxa, total: p.total, formaPagamento: p.formaPagamento,
            trocoPara: p.trocoPara, fiado: p.fiado, observacao: p.observacao, agendadoPara: p.agendadoPara ?? null,
            sinalCentavos: p.sinalCentavos ?? 0, sinalForma: p.sinalForma ?? null, chaveIdempotencia: p.chaveIdempotencia,
          })
          // Corrida: outra tx com a mesma chave ganhou entre a checagem acima e o insert. Devolve o
          // pedido dela sem reprocessar (nao insere itens/evento, nao dispara a baixa duas vezes).
          if (!criado) return pedidoId
          // Recusa preventiva por estoque (historia 03, regra 3): trava as linhas de item e barra o
          // pedido que excederia o saldo de um item com contador, ANTES de efetivar. Na mesma tx e
          // sob os mesmos locks que o trigger de baixa usa no COMMIT (nunca vai a negativo).
          await garantirEstoqueSuficiente(tx, a.lojaId, p.linhas)
          for (const l of p.linhas) await escrita.inserirLinha(tx, a.lojaId, pedidoId, l)
          if (p.enderecoId) await escrita.marcarUsoEndereco(tx, a.lojaId, p.enderecoId)
          await escrita.registrarEvento(tx, { lojaId: a.lojaId, tipo: 'pedido.criado', pedidoId, detalhes: p.evento })
          await emitir(tx, a.lojaId, pedidoId, 'novo')
          return pedidoId
        })
      } catch (e) {
        if (e instanceof ErroBanco) {
          // Corrida na sequencia diaria: outro pedido pegou o mesmo codigo; tenta o proximo.
          if (e.tipo === 'unique' && e.constraint === 'pedidos_codigo_loja') continue
          // Deadlock (40P01) entre efetivacoes concorrentes na baixa de estoque: transiente, retenta.
          if (e.sqlstate === '40P01') continue
        }
        throw e
      }
    }
    throw conflito('codigo_indisponivel', 'Não foi possível gerar o código do pedido, tente de novo')
  }

  /**
   * G13: cria um pedido NOVO a partir de um pedido ANTERIOR do mesmo cliente/loja, reusando os itens
   * do snapshot (item_id + opcoes) reresolvidos contra o cardapio de AGORA (mesma regra do criar
   * manual: preco/disponibilidade atuais; preco nunca do corpo). Se algum item nao for mais pedivel
   * agora, rejeita 422 `itens_indisponiveis` dizendo quais. Cliente/modalidade herdam do anterior;
   * endereco, taxa, observacao e pagamento podem ser sobrescritos no corpo.
   */
  async function repetir(a: Ator, anteriorId: string, b: PedidoRepetirEntrada): Promise<PedidoDetalheSaida> {
    const anterior = await repo.obterPedido(pool, a.lojaId, anteriorId)
    if (!anterior) throw naoEncontrado('Pedido não encontrado')
    if (!anterior.cliente_id) throw regraNegocio('pedido_sem_cliente', 'Pedido anterior sem cliente para repetir')
    const clienteId = anterior.cliente_id
    const modalidade = anterior.modalidade
    const enderecoId = b.endereco_id ?? (modalidade === 'entrega' ? anterior.endereco_id : null)
    const taxa = b.taxa_entrega_centavos ?? anterior.taxa_entrega_centavos
    const formaPagamento = b.forma_pagamento === undefined ? anterior.forma_pagamento : b.forma_pagamento
    const trocoPara = b.troco_para_centavos === undefined ? anterior.troco_para_centavos : b.troco_para_centavos
    const observacao = b.observacao === undefined ? anterior.observacao : b.observacao

    // Mesmas regras de borda do criar manual.
    if (modalidade === 'entrega' && !enderecoId) {
      throw regraNegocio('endereco_obrigatorio', 'Pedido de entrega exige endereço')
    }
    if (modalidade === 'retirada' && (enderecoId || taxa > 0)) {
      throw regraNegocio('retirada_sem_entrega', 'Retirada não tem endereço nem taxa de entrega')
    }
    if (trocoPara != null && formaPagamento !== 'dinheiro') {
      throw regraNegocio('troco_so_dinheiro', 'Troco só se aplica a pagamento em dinheiro')
    }
    await exigirAceiteDaLoja(pool, a.lojaId)
    if (!(await repo.clienteDaLoja(pool, a.lojaId, clienteId))) throw naoEncontrado('Cliente não encontrado')
    if (enderecoId && !(await repo.enderecoAtivoDoCliente(pool, a.lojaId, clienteId, enderecoId))) {
      throw naoEncontrado('Endereço não encontrado')
    }

    // Reconstroi as linhas do snapshot anterior (so itens ativos) e reresolve contra o cardapio agora.
    const { itens, opcoes } = await repo.itensDoPedido(pool, a.lojaId, anteriorId)
    const ativos = itens.filter((i) => !i.cancelado)
    if (ativos.length === 0) throw regraNegocio('pedido_sem_itens', 'Pedido anterior não tem itens para repetir')
    const itemIds = [...new Set(ativos.map((i) => i.item_id).filter((x): x is string => x !== null))]
    const cardapio = await repo.lerCardapio(pool, a.lojaId, itemIds)
    exigirEncomendaParaItens(cardapio, itemIds, null)
    const agora = new Date()
    const montadas: LinhaMontada[] = []
    const indisponiveis: string[] = []
    for (const it of ativos) {
      if (!it.item_id) { indisponiveis.push(it.nome_snapshot); continue } // item removido do cardapio
      const entrada: LinhaEntrada = {
        item_id: it.item_id,
        quantidade: it.quantidade,
        // Opcao sem opcao_id (removida do cardapio) sai da lista; se era de grupo obrigatorio, o
        // montador rejeita a linha e ela entra como indisponivel.
        opcoes_ids: opcoes
          .filter((o) => o.item_pedido_id === it.id && o.opcao_id !== null)
          .map((o) => o.opcao_id as string),
        observacao: it.observacao,
      }
      try {
        montadas.push(montarLinha(cardapio, entrada, agora))
      } catch {
        indisponiveis.push(it.nome_snapshot)
      }
    }
    if (indisponiveis.length > 0) {
      const lista = [...new Set(indisponiveis)].join(', ')
      throw regraNegocio('itens_indisponiveis', `Itens fora do cardápio agora, não da para repetir: ${lista}`)
    }
    const subtotal = montadas.reduce((s, l) => s + l.total_centavos, 0)
    const total = subtotal + taxa
    if (total > TETO_TOTAL) throw regraNegocio('total_acima_do_teto', 'Total acima do limite')

    const id = await inserirPedidoComRetry(a, {
      clienteId, enderecoId, modalidade, subtotal, taxa, total, formaPagamento, trocoPara, fiado: false, observacao,
      linhas: montadas,
      evento: { user_id: a.userId, origem: 'manual', modalidade, total_centavos: total, repetido_de: anteriorId },
      chaveIdempotencia: b.chave_idempotencia ?? null,
    })
    return detalhe(a, id)
  }

  /**
   * Transicao de status EM LOTE (coordenacao com o despacho e uso do painel): aplica a MESMA maquina
   * de estados do POST /:id/status a varios pedidos numa unica transacao. Tudo ou nada: se qualquer
   * pedido tiver transicao invalida, o lote inteiro e rejeitado (409). Idempotente: pedido ja no
   * status alvo e no-op (`mudou: false`). FOR UPDATE em todas as linhas serializa contra corridas.
   */
  async function transicaoLote(a: Ator, b: PedidoTransicaoLoteEntrada): Promise<PedidoTransicaoLoteSaida> {
    const ids = [...new Set(b.pedido_ids)]
    if (motivoObrigatorio(b.para) && !b.motivo) throw regraNegocio('motivo_obrigatorio', b.para === 'cancelado' ? 'Informe o motivo do cancelamento' : 'Informe o motivo do problema')
    const resultados = await comTransacao(pool, async (tx) => {
      const pedidos = await escrita.travarPedidos(tx, a.lojaId, ids)
      if (pedidos.length !== ids.length) throw naoEncontrado('Pedido não encontrado')
      const invalidos = pedidos.filter((p) => p.status !== b.para && !podeTransicionar(p.status, b.para, p.modalidade))
      if (invalidos.length > 0) {
        throw conflito('transicao_invalida', `Transição inválida para: ${invalidos.map((p) => p.codigo).join(', ')}`)
      }
      if (exigeMotoboy(b.para)) {
        const semMotoboy = pedidos.filter((p) => p.status !== b.para && !temEntregador(p))
        if (semMotoboy.length > 0) throw semMotoboyErro(semMotoboy.map((p) => p.codigo))
      }
      if (!b.confirmar_voltar_entregue) {
        const desfaz = pedidos.filter((p) => desfazEntrega(p.status, b.para))
        if (desfaz.length > 0) throw voltarDeEntregueErro(desfaz.map((p) => p.codigo))
      }
      const out: PedidoTransicaoLoteSaida['resultados'] = []
      for (const p of pedidos) {
        if (p.status === b.para) {
          out.push({ pedido_id: p.id, codigo: p.codigo, de: p.status, para: b.para, mudou: false })
          continue
        }
        if (b.para === 'entregue' && !(await escrita.registrarFormaNaEntrega(tx, a.lojaId, p.id, b.forma_pagamento))) {
          throw formaObrigatoriaErro([p.codigo])
        }
        const r = await escrita.atualizarStatus(tx, a.lojaId, p.id, p.status, b.para, b.motivo ?? null, { userId: a.userId })
        // Sob FOR UPDATE nenhuma outra transacao muda o status no meio; a guarda fecha o invariante.
        if (!r) throw conflito('status_alterado', 'Um pedido mudou de status, atualize a tela')
        if (desfazEntrega(p.status, b.para) || saiDeProblema(p.status, b.para) || b.para === 'entregue') {
          await escrita.ajustarAcertoDoPedido(tx, { lojaId: a.lojaId, pedidoId: p.id, codigo: p.codigo, para: b.para, userId: a.userId })
        }
        await escrita.registrarEvento(tx, {
          lojaId: a.lojaId, tipo: 'pedido.status_alterado', pedidoId: p.id,
          detalhes: { user_id: a.userId, de: p.status, para: b.para },
        })
        await emitir(tx, a.lojaId, p.id, b.para)
        out.push({ pedido_id: p.id, codigo: p.codigo, de: p.status, para: b.para, mudou: true })
      }
      return out
    })
    return { resultados }
  }

  async function kanban(a: Ator, q: KanbanQuery): Promise<PedidoKanbanSaida> {
    const cursor = q.cursor ? decodificarCursor(q.cursor) : undefined
    if (cursor && !q.coluna) throw new HttpError(400, 'cursor_sem_coluna', 'Cursor exige a coluna')
    const colunas: PedidoKanbanSaida['colunas'] = {}
    const zonas = await zonasAtivasDaLoja(pool, a.lojaId)
    for (const coluna of q.coluna ? [q.coluna] : COLUNAS) {
      const linhas = await repo.listarColuna(pool, a.lojaId, {
        status: coluna, modalidade: q.modalidade, origem: q.origem, data: q.data, cursor, limite: q.limite,
      })
      const pagina = linhas.slice(0, q.limite)
      const ultima = pagina.at(-1)
      const itensPorPedido = await repo.itensResumo(pool, a.lojaId, pagina.map((c) => c.id))
      colunas[coluna] = {
        itens: pagina.map(({ cursor_ts: _ts, bairro, ...c }) => ({
          ...c,
          endereco_resumo: resumoEndereco(c.endereco_resumo, bairro),
          itens: itensPorPedido.get(c.id) ?? [],
          fora_da_area: pedidoForaDaArea(zonas, { modalidade: c.modalidade, zona_id: c.zona_id, bairro }),
          destinos: destinosDoPedido(c.status, c.modalidade, c.motoboy_nome !== null || c.entrega_por_aplicativo),
        })),
        proximoCursor: linhas.length > q.limite && ultima ? codificarCursor(ultima.cursor_ts, ultima.id) : null,
      }
    }
    return { colunas }
  }

  async function encomendas(a: Ator, q: EncomendasQuery): Promise<PedidoEncomendasSaida> {
    if (q.ate < q.de) throw regraNegocio('periodo_invalido', 'A data final vem antes da inicial')
    const linhas = await repo.listarEncomendas(pool, a.lojaId, q.de, q.ate)
    const itensPorPedido = await repo.itensResumo(pool, a.lojaId, linhas.map((c) => c.id))
    const zonas = await zonasAtivasDaLoja(pool, a.lojaId)
    return {
      itens: linhas.map(({ cursor_ts: _ts, bairro, ...c }) => ({
        ...c,
        endereco_resumo: resumoEndereco(c.endereco_resumo, bairro),
        itens: itensPorPedido.get(c.id) ?? [],
        fora_da_area: pedidoForaDaArea(zonas, { modalidade: c.modalidade, zona_id: c.zona_id, bairro }),
        destinos: destinosDoPedido(c.status, c.modalidade, c.motoboy_nome !== null || c.entrega_por_aplicativo),
      })),
    }
  }

  async function registrarSinal(a: Ator, id: string, b: PedidoSinalEntrada): Promise<PedidoDetalheSaida> {
    const p = await repo.obterPedido(pool, a.lojaId, id)
    if (!p) throw naoEncontrado('Pedido não encontrado')
    if (b.sinal_centavos > p.total_centavos) {
      throw regraNegocio('sinal_maior_que_total', 'O sinal não pode ser maior que o total do pedido')
    }
    await comTransacao(pool, async (tx) => {
      await escrita.gravarSinal(tx, a.lojaId, id, b.sinal_centavos, b.sinal_forma ?? 'dinheiro')
      await escrita.registrarEvento(tx, {
        lojaId: a.lojaId, tipo: 'pedido.sinal_registrado', pedidoId: id,
        detalhes: { user_id: a.userId, sinal_centavos: b.sinal_centavos, sinal_forma: b.sinal_forma ?? 'dinheiro' },
      })
      await emitir(tx, a.lojaId, id, p.status)
    })
    return detalhe(a, id)
  }

  async function mudarStatus(a: Ator, id: string, b: PedidoStatusEntrada): Promise<PedidoDetalheSaida> {
    const p = await repo.obterPedido(pool, a.lojaId, id)
    if (!p) throw naoEncontrado('Pedido não encontrado')
    if (!podeTransicionar(p.status, b.para, p.modalidade)) {
      throw conflito('transicao_invalida', 'Mudança de status não permitida')
    }
    if (motivoObrigatorio(b.para) && !b.motivo) throw regraNegocio('motivo_obrigatorio', b.para === 'cancelado' ? 'Informe o motivo do cancelamento' : 'Informe o motivo do problema')
    if (exigeMotoboy(b.para) && !temEntregador(p)) throw semMotoboyErro([p.codigo])
    if (desfazEntrega(p.status, b.para) && !b.confirmar_voltar_entregue) throw voltarDeEntregueErro([p.codigo])
    if (b.para === 'saiu_entrega' && !b.confirmar_fora_da_area) {
      // Mesma trava do despacho: entrega fora da área e sem taxa pede confirmação antes de sair.
      const endereco = p.endereco_id ? await repo.obterEndereco(pool, a.lojaId, p.endereco_id) : null
      const zonas = await zonasAtivasDaLoja(pool, a.lojaId)
      const fora = pedidoForaDaArea(zonas, { modalidade: p.modalidade, zona_id: p.zona_id, bairro: endereco?.bairro ?? null })
      if (fora && p.taxa_entrega_centavos === 0) {
        throw regraNegocio(
          'fora_da_area_sem_taxa',
          `Fora da área de entrega e sem taxa: ${p.codigo}. Defina a taxa no pedido ou confirme a saída.`,
        )
      }
    }
    await comTransacao(pool, async (tx) => {
      if (b.para === 'entregue' && !(await escrita.registrarFormaNaEntrega(tx, a.lojaId, id, b.forma_pagamento))) {
        throw formaObrigatoriaErro([p.codigo])
      }
      const r = await escrita.atualizarStatus(tx, a.lojaId, id, p.status, b.para, b.motivo ?? null, { userId: a.userId })
      if (!r) throw conflito('status_alterado', 'O pedido mudou de status, atualize a tela')
      if (desfazEntrega(p.status, b.para) || saiDeProblema(p.status, b.para) || b.para === 'entregue') {
        await escrita.ajustarAcertoDoPedido(tx, { lojaId: a.lojaId, pedidoId: id, codigo: p.codigo, para: b.para, userId: a.userId })
      }
      await escrita.registrarEvento(tx, {
        lojaId: a.lojaId, tipo: 'pedido.status_alterado', pedidoId: id,
        detalhes: { user_id: a.userId, de: p.status, para: b.para },
      })
      await emitir(tx, a.lojaId, id, b.para)
    })
    return detalhe(a, id)
  }

  async function cancelarLinha(a: Ator, pedidoId: string, itemId: string): Promise<PedidoDetalheSaida> {
    await comTransacao(pool, async (tx) => {
      const atual = await escrita.travarPedido(tx, a.lojaId, pedidoId)
      if (!atual) throw naoEncontrado('Pedido não encontrado')
      if (!permiteCancelarLinha(atual.status)) {
        throw conflito('pedido_nao_editavel', 'Item só pode ser cancelado em novo ou em preparo')
      }
      if (!(await escrita.cancelarLinha(tx, a.lojaId, pedidoId, itemId))) throw naoEncontrado('Item não encontrado')
      if ((await escrita.contarLinhasAtivas(tx, a.lojaId, pedidoId)) === 0) {
        throw regraNegocio('ultima_linha', 'Pedido precisa de ao menos um item; cancele o pedido como problema')
      }
      await escrita.recalcularTotais(tx, a.lojaId, pedidoId)
      await escrita.registrarEvento(tx, {
        lojaId: a.lojaId, tipo: 'pedido.item_cancelado', pedidoId,
        detalhes: { user_id: a.userId, item_pedido_id: itemId },
      })
      await emitir(tx, a.lojaId, pedidoId, atual.status)
    })
    return detalhe(a, pedidoId)
  }

  async function imprimir(
    a: Ator,
    id: string,
    formato: 'html' | 'texto' | 'escpos',
    largura: number,
  ): Promise<PedidoImpressaoSaida> {
    const d = await detalhe(a, id)
    await escrita.registrarEvento(pool, {
      lojaId: a.lojaId, tipo: 'pedido.impresso', pedidoId: id, detalhes: { user_id: a.userId, formato },
    })
    const conteudo =
      formato === 'html' ? comandaHtml(d) : formato === 'escpos' ? comandaEscpos(d, largura) : comandaTexto(d, largura)
    return { formato, conteudo }
  }

  return { criarManual, repetir, encomendas, registrarSinal, kanban, detalhe, mudarStatus, transicaoLote, cancelarLinha, imprimir }
}
