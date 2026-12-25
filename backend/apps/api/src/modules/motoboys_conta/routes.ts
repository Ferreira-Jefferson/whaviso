import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { HttpError } from '../../shared/http_errors'
import { atorDoEscopo, criarServicoMotoboysConta, type Ator } from './service'
import {
  IdParams, LojaParams, MotoboyContaAtenderEntrada, MotoboyContaListaSaida, MotoboyContaUnirEntrada,
  TrazerDeLojaEntrada, TrazerDeLojaSaida,
} from './schemas'

/** Escopo efetivo = SO o resolvido pelo kernel (lojas do usuario na conta); nunca corpo/query. */
function ator(req: FastifyRequest): Ator {
  const e = req.escopo
  if (!e?.loja_ativa) throw new HttpError(422, 'loja_ativa_obrigatoria', 'Informe a loja (x-loja-id)')
  return atorDoEscopo({ ...e, loja_ativa: e.loja_ativa })
}

export const motoboysContaRoutes: FastifyPluginAsync = async (instancia) => {
  const app = instancia.withTypeProvider<ZodTypeProvider>()
  const svc = criarServicoMotoboysConta(app.pool)
  const loja = (extra: object = {}) => ({ config: { acesso: 'conteudo_de_loja' as const, ...extra } })
  const ver = [app.autenticar, app.escopoLoja, app.exigirPermissao('pessoas:ver')]
  const gerir = [app.autenticar, app.escopoLoja, app.exigirPermissao('pessoas:gerir')]
  const escrita = loja({ rateLimit: { max: 30, timeWindow: '1 minute' } })

  app.get('/', {
    ...loja(), preHandler: ver,
    schema: { response: { 200: MotoboyContaListaSaida } },
  }, async (req) => svc.listar(ator(req)))

  // Traz todos os motoboys de outra loja da conta. Destino = loja ativa.
  app.post('/trazer', {
    ...escrita, preHandler: gerir,
    schema: { body: TrazerDeLojaEntrada, response: { 200: TrazerDeLojaSaida } },
  }, async (req) => svc.trazerDeLoja(req.escopo!, ator(req), req.body.loja_origem_id))

  app.post('/:id/lojas', {
    ...escrita, preHandler: gerir,
    schema: { params: IdParams, body: MotoboyContaAtenderEntrada, response: { 200: MotoboyContaListaSaida } },
  }, async (req) => svc.atenderEm(ator(req), req.params.id, req.body.loja_destino_id))

  app.post('/:id/unir', {
    ...escrita, preHandler: gerir,
    schema: { params: IdParams, body: MotoboyContaUnirEntrada, response: { 200: MotoboyContaListaSaida } },
  }, async (req) => svc.unir(ator(req), req.params.id, req.body.outro_id))

  app.post('/:id/lojas/:lojaId/desativar', {
    ...escrita, preHandler: gerir,
    schema: { params: LojaParams, response: { 200: MotoboyContaListaSaida } },
  }, async (req) => svc.mudarAtivo(ator(req), req.params.id, req.params.lojaId, false))

  app.post('/:id/lojas/:lojaId/reativar', {
    ...escrita, preHandler: gerir,
    schema: { params: LojaParams, response: { 200: MotoboyContaListaSaida } },
  }, async (req) => svc.mudarAtivo(ator(req), req.params.id, req.params.lojaId, true))

  app.post('/:id/lojas/:lojaId/separar', {
    ...escrita, preHandler: gerir,
    schema: { params: LojaParams, response: { 200: MotoboyContaListaSaida } },
  }, async (req) => svc.separar(ator(req), req.params.id, req.params.lojaId))
}
