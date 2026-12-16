// Rotas de LGPD do console (/v1/plataforma-lgpd/*). SO operador da plataforma: acesso 'plataforma' +
// escopoOperador + permissao `lgpd:anonimizar` da grade. O operador que age vem do JWT, nunca do corpo.
import type { FastifyPluginAsync } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { AnonimizarClienteEntrada, AnonimizarClienteSaida } from '@whaviso/shared/contracts'
import { naoAutorizado } from '../../shared/http_errors'
import { cifraPadrao, type Cifra } from './cripto'
import { criarServicoLgpd } from './service'

/** Fabrica do plugin; `cifra` injetavel (testes). Padrao: cifra da MASTER_KEY (lazy). */
export function criarPlataformaLgpdRoutes(cifra?: Cifra): FastifyPluginAsync {
  return async (instancia) => {
    const app = instancia.withTypeProvider<ZodTypeProvider>()
    const svc = criarServicoLgpd(app.pool, cifra ?? cifraPadrao())

    app.post('/anonimizar-cliente', {
      config: { acesso: 'plataforma' as const, rateLimit: { max: 10, timeWindow: '1 minute' } },
      preHandler: [app.autenticar, app.escopoOperador, app.exigirPermissao('lgpd:anonimizar')],
      schema: { body: AnonimizarClienteEntrada, response: { 200: AnonimizarClienteSaida } },
    }, async (req, reply) => {
      if (!req.operador) throw naoAutorizado()
      const ator = await svc.resolverAtor(req.operador.user_id)
      reply.header('cache-control', 'no-store')
      return svc.anonimizarCliente(ator, req.body)
    })
  }
}
