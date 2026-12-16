// Rotas do CONSOLE para templates de campanha (/v1/plataforma-templates/*). So operador: toda rota
// e `acesso: 'plataforma'` e passa por `escopoOperador` (membro de loja recebe 403). Leitura exige
// `numeros_plataforma:ver` e escrita `numeros_plataforma:gerir`: o template e um artefato da conta
// WhatsApp na Meta, e a mesma equipe que gere os numeros o cadastra.
import type { FastifyPluginAsync } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import type { Permissao } from '../../shared/tenant'
import { criarServicoTemplates } from './service'
import {
  IdParams,
  PlataformaTemplateDTO,
  PlataformaTemplateLista,
  PlataformaTemplateNovo,
  PlataformaTemplatePatch,
} from './schemas'

export const criarPlataformaTemplatesRoutes = (): FastifyPluginAsync => async (instancia) => {
  const app = instancia.withTypeProvider<ZodTypeProvider>()
  const svc = criarServicoTemplates(app.pool)
  const operador = (permissao: Permissao, extra: object = {}) => ({
    config: { acesso: 'plataforma' as const, ...extra },
    preHandler: [app.autenticar, app.escopoOperador, app.exigirPermissao(permissao)],
  })

  app.get('/', {
    ...operador('numeros_plataforma:ver'),
    schema: { response: { 200: PlataformaTemplateLista } },
  }, async () => svc.listar())

  app.post('/', {
    ...operador('numeros_plataforma:gerir', { rateLimit: { max: 30, timeWindow: '1 minute' } }),
    schema: { body: PlataformaTemplateNovo, response: { 201: PlataformaTemplateDTO } },
  }, async (req, reply) => reply.status(201).send(await svc.criar(req.body)))

  app.patch('/:id', {
    ...operador('numeros_plataforma:gerir', { rateLimit: { max: 60, timeWindow: '1 minute' } }),
    schema: { params: IdParams, body: PlataformaTemplatePatch, response: { 200: PlataformaTemplateDTO } },
  }, async (req) => svc.mudar(req.params.id, req.body))
}

export const plataformaTemplatesRoutes: FastifyPluginAsync = criarPlataformaTemplatesRoutes()
