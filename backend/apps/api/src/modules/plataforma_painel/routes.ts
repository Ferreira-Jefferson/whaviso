import type { FastifyPluginAsync } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { criarServicoPainel, type OpcoesPainel } from './service'
import { CATALOGO, criarLeitorEscopoSql, garantirGradeFresca, operadorPermite } from '../../shared/tenant'
import { OperadorEu, PainelResumo, PainelSaude, PainelSerie, PainelSerieQuery } from './schemas'

export function criarPlataformaPainelRoutes(opcoes: OpcoesPainel = {}): FastifyPluginAsync {
  return async (instancia) => {
    const app = instancia.withTypeProvider<ZodTypeProvider>()
    const svc = criarServicoPainel(app.pool, opcoes)
    // Toda rota e 'plataforma' (escopo de operador); membro de loja recebe 403 do escopoOperador.
    // Nenhum parametro de loja/conta: o painel e agregado da base inteira.
    const plataforma = () => ({
      config: { acesso: 'plataforma' as const },
      preHandler: [app.autenticar, app.escopoOperador, app.exigirPermissao('painel:ver')],
    })

    // Identidade do operador: fato (vinculo ativo em `operadores`), nao permissao editavel. Responde 200
    // para qualquer autenticado, com `operador: false` para quem nao e: a sonda do front roda no 1o
    // acesso de todo dono, e um 403 aqui sujava o console de quem nunca viu o console da plataforma.
    // Nao vaza nada alem do proprio estado do caller.
    const leitor = criarLeitorEscopoSql(app.pool)
    app.get('/eu', {
      config: { acesso: 'plataforma' as const },
      preHandler: [app.autenticar],
      schema: { response: { 200: OperadorEu } },
    }, async (req) => {
      const userId = req.usuario?.user_id
      const op = userId ? await leitor.operadorDoUsuario(userId).catch(() => null) : null
      if (!op) return { operador: false, papel: '', permissoes: [] }
      // O menu do console esconde o que a grade nega ao cargo (o convidado nao ve cobranca).
      await garantirGradeFresca()
      return { operador: true, papel: op.papel, permissoes: CATALOGO.filter((d) => d.escopo === 'console' && operadorPermite(op.papel, d.chave)).map((d) => d.chave) }
    })

    app.get('/resumo', {
      ...plataforma(),
      schema: { response: { 200: PainelResumo } },
    }, async () => svc.resumo())

    app.get('/saude', {
      ...plataforma(),
      schema: { response: { 200: PainelSaude } },
    }, async () => svc.saude())

    app.get('/serie', {
      ...plataforma(),
      schema: { querystring: PainelSerieQuery, response: { 200: PainelSerie } },
    }, async (req) => svc.serie(req.query.meses))
  }
}

/** Plugin do registry: sem dependencia de segredo (so agregados, sem PII). */
export const plataformaPainelRoutes: FastifyPluginAsync = async (instancia, opts) =>
  criarPlataformaPainelRoutes()(instancia, opts)
