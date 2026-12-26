import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import type { Cifra } from '@whaviso/shared/cifra'
import { cifraPadrao } from '@whaviso/shared/cifra'
import type { ClienteMapas } from '@whaviso/shared/clientes'
import { HttpError } from '../../shared/http_errors'
import { podeVerDadosSensiveis } from '../../shared/tenant'
import { mapasPadraoDeZona } from '../../shared/area_entrega/coordenadas'
import { criarServicoPedidos, type Ator } from './service'
import {
  EncomendasQuery, IdParams, ImpressaoQuery, PedidoEncomendasSaida, PedidoSinalEntrada, ItemParams, KanbanQuery, PedidoCriarManualEntrada, PedidoDetalheSaida,
  PedidoImpressaoSaida, PedidoKanbanSaida, PedidoRepetirEntrada, PedidoStatusEntrada,
  PedidoTransicaoLoteEntrada, PedidoTransicaoLoteSaida,
} from './schemas'

/** Loja efetiva = SO a do escopo resolvido (nunca corpo/query). */
function ator(req: FastifyRequest): Ator {
  const e = req.escopo
  if (!e?.loja_ativa) throw new HttpError(422, 'loja_ativa_obrigatoria', 'Informe a loja (x-loja-id)')
  return { lojaId: e.loja_ativa, userId: e.user_id, verTelefone: podeVerDadosSensiveis(req) }
}

/** Fabrica do plugin; `cifra` e `mapas` injetaveis (testes). Padrao: cifra da MASTER_KEY (lazy) e mapas do ambiente. */
export function criarPedidosRoutes(cifra?: Cifra, mapas: ClienteMapas = mapasPadraoDeZona()): FastifyPluginAsync {
  return async (instancia) => {
    const app = instancia.withTypeProvider<ZodTypeProvider>()
    const svc = criarServicoPedidos(app.pool, () => cifra ?? cifraPadrao(), mapas)
    const loja = (extra: object = {}) => ({ config: { acesso: 'conteudo_de_loja' as const, ...extra } })
    // Ver (kanban, detalhe, impressao) e gerir (criar, transicionar, cancelar) sao permissoes separadas da grade.
    const ver = [app.autenticar, app.escopoLoja, app.exigirPermissao('pedidos:ver')]
    const guarda = [app.autenticar, app.escopoLoja, app.exigirPermissao('pedidos:gerir')]

    app.get('/', {
      ...loja(), preHandler: ver,
      schema: { querystring: KanbanQuery, response: { 200: PedidoKanbanSaida } },
    }, async (req) => svc.kanban(ator(req), req.query))

    app.post('/', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: guarda,
      schema: { body: PedidoCriarManualEntrada, response: { 201: PedidoDetalheSaida } },
    }, async (req, reply) => reply.status(201).send(await svc.criarManual(ator(req), req.body)))

    // Transicao de status EM LOTE (coordenacao com o despacho e painel). Rota estatica antes de /:id.
    app.post('/transicao', {
      ...loja(), preHandler: guarda,
      schema: { body: PedidoTransicaoLoteEntrada, response: { 200: PedidoTransicaoLoteSaida } },
    }, async (req) => svc.transicaoLote(ator(req), req.body))

    // G13: repetir um pedido anterior inteiro (cria um pedido novo a partir dele).
    app.post('/:id/repetir', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: guarda,
      schema: { params: IdParams, body: PedidoRepetirEntrada, response: { 201: PedidoDetalheSaida } },
    }, async (req, reply) => reply.status(201).send(await svc.repetir(ator(req), req.params.id, req.body)))

    // Encomendas por data de entrega (visao da semana). Rota estatica antes de /:id.
    app.get('/encomendas', {
      ...loja(), preHandler: ver,
      schema: { querystring: EncomendasQuery, response: { 200: PedidoEncomendasSaida } },
    }, async (req) => svc.encomendas(ator(req), req.query))

    app.post('/:id/sinal', {
      ...loja(), preHandler: guarda,
      schema: { params: IdParams, body: PedidoSinalEntrada, response: { 200: PedidoDetalheSaida } },
    }, async (req) => svc.registrarSinal(ator(req), req.params.id, req.body))

    app.get('/:id', {
      ...loja(), preHandler: ver,
      schema: { params: IdParams, response: { 200: PedidoDetalheSaida } },
    }, async (req) => svc.detalhe(ator(req), req.params.id))

    app.post('/:id/status', {
      ...loja(), preHandler: guarda,
      schema: { params: IdParams, body: PedidoStatusEntrada, response: { 200: PedidoDetalheSaida } },
    }, async (req) => svc.mudarStatus(ator(req), req.params.id, req.body))

    app.post('/:id/itens/:itemId/cancelar', {
      ...loja(), preHandler: guarda,
      schema: { params: ItemParams, response: { 200: PedidoDetalheSaida } },
    }, async (req) => svc.cancelarLinha(ator(req), req.params.id, req.params.itemId))

    app.get('/:id/impressao', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: ver,
      schema: { params: IdParams, querystring: ImpressaoQuery, response: { 200: PedidoImpressaoSaida } },
    }, async (req, reply) => {
      void reply.header('cache-control', 'no-store')
      return svc.imprimir(ator(req), req.params.id, req.query.formato, req.query.largura)
    })
  }
}

/** Plugin do registry: a cifra vem da MASTER_KEY da env (só para o telefone do cliente). */
export const pedidosRoutes: FastifyPluginAsync = async (instancia, opts) =>
  criarPedidosRoutes()(instancia, opts)
