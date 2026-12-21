import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { HttpError } from '../../shared/http_errors'
import { lojasComPermissao } from '../../shared/tenant'
import { cifraPadrao, type Cifra } from './cripto'
import { criarServicoContasPagar, type Ator } from './service'
import { criarServicoLinkMotoboy } from './link_motoboy'
import { pagarContaDoCaixa } from './pagar_do_caixa'
import {
  AcertoAjusteEntrada, AcertoContaSaida, AcertoLancamento, AcertoPagoSaida, AcertoPeriodoQuery, AcertoPeriodoSaida,
  ContaPagarAtualizarEntrada, ContaPagarEntrada, ContaPagarListaQuery, ContaPagarListaSaida,
  ContaPagarSaida, FornecedorAtualizarEntrada, FornecedorEntrada, FornecedorListaQuery,
  FornecedorListaSaida, FornecedorSaida, FornecedorTelefoneSaida, IdParams, PagarAcertoEntrada,
  PagarContaEntrada, MotoboyLinkCriarEntrada, MotoboyLinkCriadoSaida, MotoboyLinkItem, MotoboyLinkListaQuery,
  MotoboyLinkListaSaida, MotoboyLinkPublicoSaida, MotoboyLinkTokenParams,
} from './schemas'

/** Loja efetiva = SO a do escopo resolvido (nunca corpo/query). */
function ator(req: FastifyRequest): Ator {
  const e = req.escopo
  if (!e?.loja_ativa) throw new HttpError(422, 'loja_ativa_obrigatoria', 'Informe a loja (x-loja-id)')
  return { lojaId: e.loja_ativa, userId: e.user_id }
}

/** Fabrica do plugin; `cifra` injetavel (testes). Padrao: cifra da MASTER_KEY (lazy). */
export function criarContasPagarRoutes(cifra?: Cifra): FastifyPluginAsync {
  return async (instancia) => {
    const app = instancia.withTypeProvider<ZodTypeProvider>()
    const svc = criarServicoContasPagar(app.pool, cifra ?? cifraPadrao())
    const links = criarServicoLinkMotoboy(app.pool)
    const loja = (extra: object = {}) => ({ config: { acesso: 'conteudo_de_loja' as const, ...extra } })
    // Grade editavel: ver x gerir contas a pagar (padrao dono/gerente); revelar PII e permissao propria.
    const ver = [app.autenticar, app.escopoLoja, app.exigirPermissao('contas_pagar:ver')]
    const gerir = [app.autenticar, app.escopoLoja, app.exigirPermissao('contas_pagar:gerir')]

    // --- Fornecedores ---
    app.get('/', {
      ...loja(), preHandler: ver,
      schema: { querystring: FornecedorListaQuery, response: { 200: FornecedorListaSaida } },
    }, async (req) => svc.listarFornecedores(ator(req), req.query.incluir_inativos === 'true'))

    app.post('/', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: gerir,
      schema: { body: FornecedorEntrada, response: { 201: FornecedorSaida } },
    }, async (req, reply) => reply.status(201).send(await svc.criarFornecedor(ator(req), req.body)))

    // --- Contas a pagar (rotas estaticas antes das rotas /:id de fornecedor) ---
    app.get('/contas', {
      ...loja(), preHandler: ver,
      schema: { querystring: ContaPagarListaQuery, response: { 200: ContaPagarListaSaida } },
    }, async (req) => svc.listarContas(ator(req), {
      credorTipo: req.query.credor_tipo,
      status: req.query.status,
      de: req.query.de,
      ate: req.query.ate,
    }))

    app.post('/contas', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: gerir,
      schema: { body: ContaPagarEntrada, response: { 201: ContaPagarSaida } },
    }, async (req, reply) => reply.status(201).send(await svc.criarConta(ator(req), req.body)))

    app.patch('/contas/:id', {
      ...loja(), preHandler: gerir,
      schema: { params: IdParams, body: ContaPagarAtualizarEntrada, response: { 200: ContaPagarSaida } },
    }, async (req) => svc.atualizarConta(ator(req), req.params.id, req.body))

    app.post('/contas/:id/parar-repeticao', {
      ...loja(), preHandler: gerir,
      schema: { params: IdParams, response: { 200: ContaPagarSaida } },
    }, async (req) => svc.pararRepeticao(ator(req), req.params.id))

    app.post('/contas/:id/pagar', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: gerir,
      schema: { params: IdParams, body: PagarContaEntrada, response: { 200: ContaPagarSaida } },
    }, async (req) => {
      const a = ator(req)
      // "Saiu do caixa": a sangria e a baixa da conta numa transação só. Depois, `pagarConta` só devolve a conta paga.
      if (req.body.saiu_do_caixa) await pagarContaDoCaixa(app.pool, a, req.params.id, req.body.valor_centavos)
      return svc.pagarConta(a, req.params.id, req.body.valor_centavos)
    })

    // --- Acerto do motoboy por periodo (rotas estaticas; antes das rotas /:id de fornecedor) ---
    app.get('/acertos', {
      ...loja(), preHandler: ver,
      schema: { querystring: AcertoPeriodoQuery, response: { 200: AcertoPeriodoSaida } },
    }, async (req) => svc.acertoPeriodo(ator(req), req.query.de, req.query.ate))

    // Acerto somado das lojas da conta (so leitura). So as lojas do escopo em que o papel ve contas a pagar.
    app.get('/acertos/conta', {
      ...loja(), preHandler: ver,
      schema: { querystring: AcertoPeriodoQuery, response: { 200: AcertoContaSaida } },
    }, async (req) => {
      const e = req.escopo!
      const ids = lojasComPermissao(e, 'contas_pagar:ver')
      return svc.acertoConta(ids.length > 0 ? ids : [ator(req).lojaId], req.query.de, req.query.ate)
    })

    app.post('/acertos/ajuste', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: gerir,
      schema: { body: AcertoAjusteEntrada, response: { 201: AcertoLancamento } },
    }, async (req, reply) => reply.status(201).send(await svc.lancarAjuste(ator(req), req.body)))

    app.post('/acertos/pagar', {
      ...loja({ rateLimit: { max: 60, timeWindow: '1 minute' } }), preHandler: gerir,
      schema: { body: PagarAcertoEntrada, response: { 200: AcertoPagoSaida } },
    }, async (req) => svc.pagarAcerto(ator(req), req.body))

    // --- Link só de leitura do motoboy (ele não tem login) ---
    // O dono gera, lista e revoga (contas_pagar:gerir). Rotas estáticas: não colidem com `/:id`.
    app.post('/motoboy-links', {
      ...loja({ rateLimit: { max: 30, timeWindow: '1 minute' } }), preHandler: gerir,
      schema: { body: MotoboyLinkCriarEntrada, response: { 201: MotoboyLinkCriadoSaida } },
    }, async (req, reply) => {
      void reply.header('cache-control', 'no-store')
      const a = ator(req)
      return reply.status(201).send(await links.criar(a, req.body.motoboy_id, req.body.validade_dias))
    })

    app.get('/motoboy-links', {
      ...loja(), preHandler: gerir,
      schema: { querystring: MotoboyLinkListaQuery, response: { 200: MotoboyLinkListaSaida } },
    }, async (req) => links.listar(ator(req), req.query.motoboy_id))

    app.post('/motoboy-links/:id/revogar', {
      ...loja({ rateLimit: { max: 30, timeWindow: '1 minute' } }), preHandler: gerir,
      schema: { params: IdParams, response: { 200: MotoboyLinkItem } },
    }, async (req) => links.revogar(ator(req), req.params.id))

    // Página pública do motoboy: SEM login. O token (hash no banco) é a única credencial; vale só para o
    // motoboy do link. Rate limit por IP e sem cache. Token errado, expirado ou revogado: 404 igual.
    app.get('/motoboy-publico/:token', {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: { params: MotoboyLinkTokenParams, response: { 200: MotoboyLinkPublicoSaida } },
    }, async (req, reply) => {
      void reply.header('cache-control', 'no-store')
      return links.lerPublico(req.params.token)
    })

    // --- Fornecedor por id ---
    app.get('/:id', {
      ...loja(), preHandler: ver,
      schema: { params: IdParams, response: { 200: FornecedorSaida } },
    }, async (req) => svc.obterFornecedor(ator(req), req.params.id))

    app.patch('/:id', {
      ...loja(), preHandler: gerir,
      schema: { params: IdParams, body: FornecedorAtualizarEntrada, response: { 200: FornecedorSaida } },
    }, async (req) => svc.atualizarFornecedor(ator(req), req.params.id, req.body))

    app.post('/:id/ativar', {
      ...loja(), preHandler: gerir,
      schema: { params: IdParams, response: { 200: FornecedorSaida } },
    }, async (req) => svc.alterarAtivoFornecedor(ator(req), req.params.id, true))

    app.post('/:id/desativar', {
      ...loja(), preHandler: gerir,
      schema: { params: IdParams, response: { 200: FornecedorSaida } },
    }, async (req) => svc.alterarAtivoFornecedor(ator(req), req.params.id, false))

    // Telefone do fornecedor em claro (PII): so dono/gerente, rate limit, sem cache, auditado sem o valor.
    app.post('/:id/telefone/revelar', {
      // hook preHandler: o limite roda depois da checagem de permissão, então quem não pode recebe 403, não 429.
      ...loja({ rateLimit: { max: 10, timeWindow: '1 minute', hook: 'preHandler' } }),
      preHandler: [app.autenticar, app.escopoLoja, app.exigirPermissao('dados_sensiveis:revelar')],
      schema: { params: IdParams, response: { 200: FornecedorTelefoneSaida } },
    }, async (req, reply) => {
      void reply.header('cache-control', 'no-store')
      return svc.revelarTelefone(ator(req), req.params.id)
    })
  }
}

/** Plugin do registry: a cifra vem da MASTER_KEY da env (kernel @whaviso/shared/cifra). */
export const contasPagarRoutes: FastifyPluginAsync = async (instancia, opts) =>
  criarContasPagarRoutes()(instancia, opts)
