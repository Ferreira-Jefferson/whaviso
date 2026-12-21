import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { HttpError } from '../../shared/http_errors'
import {
  AdicionarPedidosEntrada, AtribuirMotoboyEntrada, ConcluirCorridaEntrada, CorridaEntrada, CorridaPedidoParams, CorridaSaida,
  DespachoModoEntrada, DespachoModoSaida, DespachoPainelSaida, EntregaAjusteEntrada, EntregaAjusteSaida, IdParams, MotoboySeletorListaSaida, PedidoDespachoSaida, ReordenarParadasEntrada, RetiradaEntrada, SaidaEntrada,
} from './schemas'
import * as service from './service'

/** O corpo é opcional (as chamadas antigas não enviam nada), por isso a validação é manual. */
function lerSaida(corpo: unknown): { confirmou: boolean; porAplicativo: boolean } {
  if (corpo === undefined || corpo === null) return { confirmou: false, porAplicativo: false }
  const r = SaidaEntrada.safeParse(corpo)
  if (!r.success) throw new HttpError(400, 'entrada_invalida', 'Entrada inválida: (corpo)')
  return { confirmou: r.data.confirmar_fora_da_area === true, porAplicativo: r.data.por_aplicativo === true }
}
/** Corpo opcional da retirada: a forma de pagamento escolhida no toque. */
function lerRetirada(corpo: unknown) {
  if (corpo === undefined || corpo === null) return undefined
  const r = RetiradaEntrada.safeParse(corpo)
  if (!r.success) throw new HttpError(400, 'entrada_invalida', 'Entrada inválida: (corpo)')
  return r.data.forma_pagamento
}
/** Corpo opcional do concluir: a forma de pagamento dos pedidos que ainda não têm. */
function lerFormas(corpo: unknown) {
  if (corpo === undefined || corpo === null) return undefined
  const r = ConcluirCorridaEntrada.safeParse(corpo)
  if (!r.success) throw new HttpError(400, 'entrada_invalida', 'Entrada inválida: (corpo)')
  return r.data.formas
}
const confirmouForaDaArea = (corpo: unknown) => lerSaida(corpo).confirmou
import type { Ator } from './service'

/** Loja efetiva = SO a do escopo resolvido (nunca corpo/query). */
function ator(req: FastifyRequest): Ator {
  const e = req.escopo
  if (!e?.loja_ativa) throw new HttpError(422, 'loja_ativa_obrigatoria', 'Informe a loja (x-loja-id)')
  return { lojaId: e.loja_ativa, userId: e.user_id, lojasVisiveis: e.loja_ids }
}

export const despachoRoutes: FastifyPluginAsync = async (instancia) => {
  const app = instancia.withTypeProvider<ZodTypeProvider>()
  const config = { acesso: 'conteudo_de_loja' as const }
  // Despacho e operacao do kanban: quem gerencia pedidos (dono, gerente e atendente).
  const operar = { config, preHandler: [app.autenticar, app.escopoLoja, app.exigirPermissao('pedidos:gerir')] }

  app.get('/', { ...operar, schema: { response: { 200: DespachoPainelSaida } } },
    async (req) => service.painel(app.pool, ator(req)))

  // Seletor leve de motoboys para montar a corrida (so id, nome, veiculo, ativo; sem PII).
  app.get('/seletor', { ...operar, schema: { response: { 200: MotoboySeletorListaSaida } } },
    async (req) => service.seletorMotoboys(app.pool, ator(req)))

  // Modo do despacho da conta: ler e quem opera; mudar e de quem gerencia lojas (dono, gerente).
  app.get('/modo', { ...operar, schema: { response: { 200: DespachoModoSaida } } },
    async (req) => service.obterModo(app.pool, ator(req)))

  app.put('/modo', {
    config, preHandler: [app.autenticar, app.escopoLoja, app.exigirPermissao('lojas:gerir')],
    schema: { body: DespachoModoEntrada, response: { 200: DespachoModoSaida } },
  }, async (req) => service.definirModo(app.pool, ator(req), req.body.modo))

  // Entrega fora da area: o dono define a taxa e o valor do motoboy antes de o pedido sair.
  app.put('/pedidos/:id/entrega', {
    ...operar, schema: { params: IdParams, body: EntregaAjusteEntrada, response: { 200: EntregaAjusteSaida } },
  }, async (req) => service.ajustarEntregaPedido(
    app.pool, ator(req), req.params.id, req.body.taxa_entrega_centavos, req.body.valor_motoboy_centavos))

  // --- Motoboy do pedido ---
  app.post('/pedidos/:id/motoboy', {
    ...operar, schema: { params: IdParams, body: AtribuirMotoboyEntrada, response: { 200: PedidoDespachoSaida } },
  }, async (req) => service.atribuirMotoboyPedido(app.pool, ator(req), req.params.id, req.body.motoboy_id))

  app.post('/pedidos/:id/motoboy/remover', {
    ...operar, schema: { params: IdParams, response: { 200: PedidoDespachoSaida } },
  }, async (req) => service.removerMotoboyPedido(app.pool, ator(req), req.params.id))

  // Saida avulsa (pronto + motoboy -> saiu_entrega) e retirada (pronto -> entregue).
  app.post('/pedidos/:id/sair', {
    ...operar, schema: { params: IdParams, response: { 200: PedidoDespachoSaida } },
  }, async (req) => {
    const s = lerSaida(req.body)
    return service.sairPedido(app.pool, ator(req), req.params.id, s.confirmou, s.porAplicativo)
  })

  app.post('/pedidos/:id/retirado', {
    ...operar, schema: { params: IdParams, response: { 200: PedidoDespachoSaida } },
  }, async (req) => service.marcarRetirado(app.pool, ator(req), req.params.id, lerRetirada(req.body)))

  // --- Corridas ---
  app.post('/corridas', {
    ...operar, schema: { body: CorridaEntrada, response: { 201: CorridaSaida } },
  }, async (req, reply) => reply.status(201).send(await service.criarCorrida(app.pool, ator(req), req.body)))

  app.get('/corridas/:id', {
    ...operar, schema: { params: IdParams, response: { 200: CorridaSaida } },
  }, async (req) => service.obterCorrida(app.pool, ator(req), req.params.id))

  app.post('/corridas/:id/pedidos', {
    ...operar, schema: { params: IdParams, body: AdicionarPedidosEntrada, response: { 200: CorridaSaida } },
  }, async (req) => service.adicionarPedidos(app.pool, ator(req), req.params.id, req.body.pedido_ids))

  app.post('/corridas/:id/pedidos/:pedidoId/remover', {
    ...operar, schema: { params: CorridaPedidoParams, response: { 200: CorridaSaida } },
  }, async (req) => service.removerPedido(app.pool, ator(req), req.params.id, req.params.pedidoId))

  app.put('/corridas/:id/ordem', {
    ...operar, schema: { params: IdParams, body: ReordenarParadasEntrada, response: { 200: CorridaSaida } },
  }, async (req) => service.reordenar(app.pool, ator(req), req.params.id, req.body.pedido_ids))

  app.post('/corridas/:id/motoboy', {
    ...operar, schema: { params: IdParams, body: AtribuirMotoboyEntrada, response: { 200: CorridaSaida } },
  }, async (req) => service.atribuirMotoboyCorrida(app.pool, ator(req), req.params.id, req.body.motoboy_id))

  app.post('/corridas/:id/despachar', {
    ...operar, schema: { params: IdParams, response: { 200: CorridaSaida } },
  }, async (req) => service.despachar(app.pool, ator(req), req.params.id, confirmouForaDaArea(req.body)))

  app.post('/corridas/:id/concluir', {
    ...operar, schema: { params: IdParams, response: { 200: CorridaSaida } },
  }, async (req) => service.concluir(app.pool, ator(req), req.params.id, lerFormas(req.body)))

  app.post('/corridas/:id/cancelar', {
    ...operar, schema: { params: IdParams, response: { 200: CorridaSaida } },
  }, async (req) => service.cancelar(app.pool, ator(req), req.params.id))
}
