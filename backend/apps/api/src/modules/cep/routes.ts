import type { FastifyPluginAsync } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { NaoEncontrado, regraNegocio } from '../../shared/http_errors'
import { CepParams, EnderecoDoCepSaida } from './schemas'
import { consultarCep, normalizarCep, type OpcoesCep } from './service'

/** `opcoes` injetável nos testes (sem rede real). */
export function criarCepRoutes(opcoes: OpcoesCep = {}): FastifyPluginAsync {
  return async (instancia) => {
    const app = instancia.withTypeProvider<ZodTypeProvider>()

    // Sem escopo de loja: o CEP é dado público e o onboarding consulta antes de existir loja. Só login.
    app.get('/:cep', {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      preHandler: [app.autenticar],
      schema: { params: CepParams, response: { 200: EnderecoDoCepSaida } },
    }, async (req) => {
      const cep = normalizarCep(req.params.cep)
      if (!cep) throw regraNegocio('cep_invalido', 'CEP inválido.')
      let endereco
      try {
        endereco = await consultarCep(cep, opcoes)
      } catch {
        // Sem detalhe do erro: o corpo da resposta do provedor não sai daqui.
        throw regraNegocio('cep_indisponivel', 'Não foi possível consultar o CEP agora. Preencha o endereço à mão.')
      }
      if (!endereco) throw new NaoEncontrado('CEP não encontrado.')
      return endereco
    })
  }
}

export const cepRoutes: FastifyPluginAsync = async (instancia, opts) => criarCepRoutes()(instancia, opts)
