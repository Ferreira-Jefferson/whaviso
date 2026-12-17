// Rotas do CONSOLE (`/v1/plataforma-numeros`): o OPERADOR da plataforma gere os numeros de
// QUALQUER loja. Camada FINA sobre o kernel compartilhado `shared/numeros` (dono da tabela, da
// regra e do segredo); este modulo nao acessa o banco direto nem importa outro modulo.
//
// Escopo (SEC-003): toda rota e `acesso: 'plataforma'` + `escopoOperador`; um membro de loja cai
// no bloqueio-por-padrao do escopo de operador (403). A loja alvo vem SEMPRE de params validados
// por Zod (`:lojaId`) ou e resolvida a partir do numero (`:id`); NUNCA do corpo/query. O operador
// e global por desenho: nao ha isolamento por tenant aqui, mas ha a grade de permissao de console
// (`numeros_plataforma:ver` / `:gerir`).
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { Invalido } from '../../shared/http_errors'
import {
  depsDeProducao,
  servicoNumeros as service,
  type DepsNumeros,
} from '../../shared/numeros'
import {
  listaNumerosSaida,
  lojaIdParam,
  numeroAnexarEntrada,
  numeroConectarEntrada,
  numeroIdParam,
  numeroReconectarEntrada,
  numeroSaida,
  numeroStatusEntrada,
} from './schemas'

const ACESSO = 'plataforma' as const
const LIMITE_SENSIVEL = { max: 5, timeWindow: '1 minute' }

/** Monta as rotas com um resolvedor PREGUICOSO de dependencias (cifra + porta Meta). */
function registrar(app: FastifyInstance, obterDeps: () => DepsNumeros): void {
  const r = app.withTypeProvider<ZodTypeProvider>()
  const ver = [app.autenticar, app.escopoOperador, app.exigirPermissao('numeros_plataforma:ver')]
  const gerir = [app.autenticar, app.escopoOperador, app.exigirPermissao('numeros_plataforma:gerir')]
  const base = { config: { acesso: ACESSO } }
  const sensivel = { config: { acesso: ACESSO, rateLimit: LIMITE_SENSIVEL } }

  // GET /lojas/:lojaId/numeros: lista os numeros de uma loja alvo.
  r.get(
    '/lojas/:lojaId/numeros',
    { ...base, preHandler: ver, schema: { params: lojaIdParam, response: { 200: listaNumerosSaida } } },
    async (req) => {
      await service.garantirLoja(app.pool, req.params.lojaId)
      return { numeros: await service.listar(app.pool, req.params.lojaId) }
    },
  )

  // POST /lojas/:lojaId/numeros: conecta um numero numa loja alvo (Embedded Signup). Rate limit.
  r.post(
    '/lojas/:lojaId/numeros',
    {
      ...sensivel,
      preHandler: gerir,
      schema: { params: lojaIdParam, body: numeroConectarEntrada, response: { 201: numeroSaida } },
    },
    async (req, reply) => {
      await service.garantirLoja(app.pool, req.params.lojaId)
      const b = req.body
      const saida = await service.conectar(app.pool, obterDeps(), {
        lojaId: req.params.lojaId,
        codigo: b.codigo,
        redirectUri: b.redirect_uri,
        wabaId: b.waba_id,
        phoneNumberId: b.phone_number_id,
      })
      // Log so com ids/estado; nunca o token nem o numero (SEC-024).
      req.log.info(
        { numero_id: saida.id, loja_id: saida.loja_id, acao: 'conectado', via: 'console' },
        'número conectado (console)',
      )
      void reply.code(201)
      return saida
    },
  )

  // POST /lojas/:lojaId/numeros/anexar: anexa uma WABA que o provedor/operador JA possui, SEM
  // Embedded Signup (nao ha code quando o dono do app roda o fluxo). Recebe um access_token de
  // system user com acesso a WABA. Rate limit (sensivel: recebe token).
  r.post(
    '/lojas/:lojaId/numeros/anexar',
    {
      ...sensivel,
      preHandler: gerir,
      schema: { params: lojaIdParam, body: numeroAnexarEntrada, response: { 201: numeroSaida } },
    },
    async (req, reply) => {
      await service.garantirLoja(app.pool, req.params.lojaId)
      const b = req.body
      const saida = await service.anexar(app.pool, obterDeps(), {
        lojaId: req.params.lojaId,
        wabaId: b.waba_id,
        phoneNumberId: b.phone_number_id,
        token: b.access_token,
      })
      // Log so com ids/estado; nunca o token (SEC-024).
      req.log.info(
        { numero_id: saida.id, loja_id: saida.loja_id, acao: 'anexado', via: 'console' },
        'número anexado (console)',
      )
      void reply.code(201)
      return saida
    },
  )

  // GET /numeros/:id: detalhe de um numero (a loja e resolvida a partir do id). 404 se nao existe.
  r.get(
    '/numeros/:id',
    { ...base, preHandler: ver, schema: { params: numeroIdParam, response: { 200: numeroSaida } } },
    async (req) => {
      const lojaId = await service.resolverLoja(app.pool, req.params.id)
      return service.detalhar(app.pool, lojaId, req.params.id)
    },
  )

  // PATCH /numeros/:id/status: pausar, reativar, remover (sem DELETE).
  r.patch(
    '/numeros/:id/status',
    {
      ...base,
      preHandler: gerir,
      schema: { params: numeroIdParam, body: numeroStatusEntrada, response: { 200: numeroSaida } },
    },
    async (req) => {
      const lojaId = await service.resolverLoja(app.pool, req.params.id)
      // O console exige o motivo da pausa: a tela mostra motivo, autor e data a quem abrir depois.
      if (req.body.acao === 'pausar' && !req.body.motivo) {
        throw new Invalido('Informe o motivo da pausa')
      }
      const saida = await service.mudarStatus(app.pool, lojaId, req.params.id, req.body.acao, {
        motivo: req.body.motivo,
        userId: req.usuario?.user_id ?? null,
      })
      req.log.info(
        { numero_id: saida.id, loja_id: saida.loja_id, acao: req.body.acao, via: 'console' },
        'número status (console)',
      )
      return saida
    },
  )

  // POST /numeros/:id/reconectar: rotaciona o token. Rate limit.
  r.post(
    '/numeros/:id/reconectar',
    {
      ...sensivel,
      preHandler: gerir,
      schema: { params: numeroIdParam, body: numeroReconectarEntrada, response: { 200: numeroSaida } },
    },
    async (req) => {
      const lojaId = await service.resolverLoja(app.pool, req.params.id)
      const saida = await service.reconectar(app.pool, obterDeps(), lojaId, req.params.id, req.body.codigo, req.body.redirect_uri)
      req.log.info(
        { numero_id: saida.id, loja_id: saida.loja_id, acao: 'reconectado', via: 'console' },
        'número reconectado (console)',
      )
      return saida
    },
  )
}

/** Plugin de PRODUCAO: resolve deps preguicosamente de `app.env` (MASTER_KEY + Meta). */
export const plataformaNumerosRoutes: FastifyPluginAsync = async (app) => {
  let cache: DepsNumeros | null = null
  registrar(app, () => (cache ??= depsDeProducao(app.env)))
}

/** Fabrica para TESTE: injeta `onboarding` (stub) e `cripto` com chave de teste. */
export function criarRotasPlataformaNumeros(deps: DepsNumeros): FastifyPluginAsync {
  return async (app) => {
    registrar(app, () => deps)
  }
}
