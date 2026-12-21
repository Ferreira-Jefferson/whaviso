import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { HttpError } from '../../shared/http_errors'
import { criarServicoCaixa, type Ator } from './service'
import {
  CaixaAbrirEntrada, CaixaFecharEntrada, CaixaRelatorioSaida, CaixaSaida, FiadoBaixaEntrada,
  FiadoCandidatosSaida, FiadoListaSaida, FiadoMarcadoSaida, IdParams, MovimentoEntrada, MovimentoSaida,
  FiadoListaQuery, PedidoIdParams, SessaoAbertaSaida,
} from './schemas'

/** Loja efetiva = SO a do escopo resolvido (nunca corpo/query). */
function ator(req: FastifyRequest): Ator {
  const e = req.escopo
  if (!e?.loja_ativa) throw new HttpError(422, 'loja_ativa_obrigatoria', 'Informe a loja (x-loja-id)')
  return { lojaId: e.loja_ativa, userId: e.user_id }
}

export function criarCaixaRoutes(): FastifyPluginAsync {
  return async (instancia) => {
    const app = instancia.withTypeProvider<ZodTypeProvider>()
    const svc = criarServicoCaixa(app.pool)
    const loja = (extra: object = {}) => ({ config: { acesso: 'conteudo_de_loja' as const, ...extra } })
    const ver = [app.autenticar, app.escopoLoja, app.exigirPermissao('caixa:ver')]
    const guarda = [app.autenticar, app.escopoLoja, app.exigirPermissao('caixa:gerir')]

    app.post('/abrir', {
      ...loja(), preHandler: guarda,
      schema: { body: CaixaAbrirEntrada, response: { 201: CaixaSaida } },
    }, async (req, reply) => reply.status(201).send(await svc.abrir(ator(req), req.body)))

    app.get('/aberto', {
      ...loja(), preHandler: ver,
      schema: { response: { 200: SessaoAbertaSaida } },
    }, async (req) => svc.sessaoAberta(ator(req)))

    app.get('/ultimo-fechado', {
      ...loja(), preHandler: ver,
      schema: { response: { 200: SessaoAbertaSaida } },
    }, async (req) => svc.ultimoFechado(ator(req)))

    // Fiado (cliente que paga depois). Rotas fixas antes das de :id.
    app.get('/fiado', {
      ...loja(), preHandler: ver,
      schema: { querystring: FiadoListaQuery, response: { 200: FiadoListaSaida } },
    }, async (req) => svc.fiadoLista(ator(req), req.query.cliente_id))

    app.get('/fiado/candidatos', {
      ...loja(), preHandler: ver,
      schema: { response: { 200: FiadoCandidatosSaida } },
    }, async (req) => svc.fiadoCandidatos(ator(req)))

    app.post('/fiado/:pedidoId', {
      ...loja(), preHandler: guarda,
      schema: { params: PedidoIdParams, response: { 201: FiadoMarcadoSaida } },
    }, async (req, reply) => reply.status(201).send(await svc.fiadoMarcar(ator(req), req.params.pedidoId)))

    app.post('/fiado/:pedidoId/baixa', {
      ...loja(), preHandler: guarda,
      schema: { params: PedidoIdParams, body: FiadoBaixaEntrada, response: { 200: FiadoMarcadoSaida } },
    }, async (req) => svc.fiadoBaixa(ator(req), req.params.pedidoId, req.body.forma_pagamento))

    app.post('/:id/movimentos', {
      ...loja({ rateLimit: { max: 120, timeWindow: '1 minute' } }), preHandler: guarda,
      schema: { params: IdParams, body: MovimentoEntrada, response: { 201: MovimentoSaida } },
    }, async (req, reply) => reply.status(201).send(await svc.registrar(ator(req), req.params.id, req.body)))

    app.post('/:id/fechar', {
      ...loja(), preHandler: guarda,
      schema: { params: IdParams, body: CaixaFecharEntrada, response: { 200: CaixaSaida } },
    }, async (req) => svc.fechar(ator(req), req.params.id, req.body))

    app.post('/:id/incluir-anteriores', {
      ...loja(), preHandler: guarda,
      schema: { params: IdParams, response: { 200: CaixaSaida } },
    }, async (req) => svc.incluirAnteriores(ator(req), req.params.id))

    app.get('/:id/relatorio', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: ver,
      schema: { params: IdParams, response: { 200: CaixaRelatorioSaida } },
    }, async (req) => svc.relatorio(ator(req), req.params.id))
  }
}

/** Plugin do registry. */
export const caixaRoutes: FastifyPluginAsync = async (instancia, opts) =>
  criarCaixaRoutes()(instancia, opts)
