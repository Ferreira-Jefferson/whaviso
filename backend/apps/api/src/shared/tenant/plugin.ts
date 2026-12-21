// Plugin Fastify de escopo de loja (F3, etapa 7). Resolve o escopo do membro, fixa a
// loja ativa SO quando ela pertence ao conjunto resolvido, e expoe `request.escopo`.
//
// Regras adversariais:
//   - a loja ativa vem APENAS do header `x-loja-id` ou de um parametro de ROTA; NUNCA do
//     corpo, da query ou de um claim do token (SEC-002). loja_id forjado nesses canais
//     e simplesmente ignorado: o efetivo e sempre o conjunto de `membros`.
//   - loja ativa fora do escopo -> 404 (nao vaza existencia) e auditoria de negacao.
//   - leitura de escopo que falha -> FALHA FECHADA (503, nega), nunca segue sem escopo.
//
// Plugin PURO (`fastify-plugin`); F4 registra injetando o `LeitorEscopo` (e, opcional, um
// executor para a auditoria de negacao).
import fp from 'fastify-plugin'
import type {
  FastifyPluginAsync,
  FastifyReply,
  FastifyRequest,
  preHandlerHookHandler,
} from 'fastify'
import type { EscopoLoja, PapelMembro } from '@whaviso/shared/contracts'
import { HttpError, naoAutorizado, naoEncontrado, proibido, regraNegocio } from '../http_errors'
import { registrarEventoAcesso, type ExecutorAuditoria } from '../eventos_auth'
import type { LeitorEscopo } from './leitor_escopo'
import { ErroEscopoAmbiguo, montarEscopoLoja } from './escopo'
import { escopoTemPapel } from './consulta'
import type { Permissao } from './papeis'
import { operadorPermite, papelPermite } from './papeis'
import { definicaoDe } from './catalogo'
import { garantirGradeFresca } from './grade'

export interface OpcoesGuardaPermissao {
  /**
   * Resposta quando nao ha loja ativa. Padrao: 403 `proibido`. `'obrigatoria'`: 422
   * `loja_ativa_obrigatoria` (contrato das leituras que antes nao tinham guard de permissao).
   */
  lojaAusente?: 'proibido' | 'obrigatoria'
}

/**
 * Ponte de acesso assistido (consentimento da loja para o operador). Injetada para manter o
 * kernel de escopo DESACOPLADO do dominio de suporte (shared/tenant nao importa o kernel de
 * acesso). Sem ela, o operador sem vinculo de membro e negado como antes.
 */
export interface AcessoAssistido {
  /** Grant de suporte ATIVO para a loja (revogado_em null e nao expirado), ou null. */
  grantAtivo(lojaId: string): Promise<{ id: string } | null>
  /** conta_id da loja ATIVA alvo, ou null se nao existe ou esta inativa. */
  contaDaLoja(lojaId: string): Promise<string | null>
  /** Auditoria append-only de cada requisicao atendida em sessao assistida. */
  registrarUso(p: {
    acessoId: string
    operadorUserId: string
    lojaId: string
    acao: string
  }): Promise<void>
}

export interface OpcoesEscopoLoja {
  leitor: LeitorEscopo
  /** Executor para gravar a auditoria de negacao; opcional (sem ele, nao audita). */
  auditoria?: ExecutorAuditoria
  /** Ponte de acesso assistido; opcional (sem ela, operador sem vinculo e negado). */
  acessoAssistido?: AcessoAssistido
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Escopo de loja resolvido; null ate `escopoLoja` rodar com sucesso. */
    escopo: EscopoLoja | null
    /** Sessao assistida ativa (operador com consentimento da loja); null fora dela. Read-only. */
    assistido: { acesso_id: string } | null
  }
  interface FastifyInstance {
    escopoLoja: preHandlerHookHandler
    /** Como `escopoLoja`, mas usuario sem vinculo NAO e negado: deixa `req.escopo = null` e o
     *  handler decide (ex.: GET /lojas devolve lista vazia para quem ainda vai criar a 1a loja). */
    escopoLojaOpcional: preHandlerHookHandler
    /** Guarda: exige que o papel na loja ativa esteja entre os informados. */
    exigirPapel: (...papeis: PapelMembro[]) => preHandlerHookHandler
    /** Guarda: exige uma permissao (tabela de papeis) na loja ativa. */
    exigirPermissao: (permissao: Permissao, opcoes?: OpcoesGuardaPermissao) => preHandlerHookHandler
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Le a loja solicitada apenas de header e parametro de rota. null se ausente/malformada. */
function lerLojaSolicitada(req: FastifyRequest): string | null {
  const header = req.headers['x-loja-id']
  const doHeader = Array.isArray(header) ? header[0] : header
  const params = (req.params ?? {}) as Record<string, unknown>
  const doParam = params['lojaId'] ?? params['loja_id']
  const bruto = doHeader ?? (typeof doParam === 'string' ? doParam : undefined)
  if (typeof bruto !== 'string' || !UUID_RE.test(bruto)) return null
  return bruto
}

const plugin: FastifyPluginAsync<OpcoesEscopoLoja> = async (app, opcoes) => {
  app.decorateRequest('escopo', null)
  app.decorateRequest('assistido', null)

  /**
   * Tenta a ponte de acesso assistido para a loja solicitada: se o usuario for operador da
   * plataforma COM consentimento ativo daquela loja, monta um escopo READ-ONLY (sem papel) e
   * registra o uso na auditoria. Retorna true se assumiu o escopo (o chamador deve parar).
   * A restricao a somente-leitura e imposta em `exigirPermissao` (GET + chave `:ver`).
   */
  const tentarAssistido = async (
    req: FastifyRequest,
    reply: FastifyReply,
    userId: string,
    solicitada: string | null,
  ): Promise<boolean> => {
    if (!solicitada || !opcoes.acessoAssistido) return false
    const operador = await opcoes.leitor.operadorDoUsuario(userId).catch(() => null)
    if (!operador) return false
    const grant = await opcoes.acessoAssistido.grantAtivo(solicitada)
    if (!grant) return false
    const contaId = await opcoes.acessoAssistido.contaDaLoja(solicitada)
    if (!contaId) return false
    req.escopo = {
      tipo: 'loja',
      user_id: userId,
      conta_id: contaId,
      loja_ids: [solicitada],
      papel_por_loja: {},
      loja_ativa: solicitada,
    }
    req.assistido = { acesso_id: grant.id }
    // Toda requisicao atendida em sessao assistida e auditada (acao = metodo + rota, sem PII).
    await opcoes.acessoAssistido.registrarUso({
      acessoId: grant.id,
      operadorUserId: userId,
      lojaId: solicitada,
      acao: `${req.method} ${req.routeOptions?.url ?? ''}`.trim(),
    })
    reply.header('cache-control', 'no-store')
    return true
  }

  // Nucleo compartilhado. `tolerante`: usuario sem vinculo nao e negado (req.escopo fica null).
  const resolver = async (req: FastifyRequest, reply: FastifyReply, tolerante: boolean) => {
    const userId = req.usuario?.user_id
    if (!userId) throw naoAutorizado()

    const solicitada = lerLojaSolicitada(req)

    let vinculos
    try {
      vinculos = await opcoes.leitor.lojasDoUsuario(userId)
    } catch {
      // Falha fechada: sem escopo confiavel, nega (nunca "passa na duvida").
      throw new HttpError(503, 'escopo_indisponivel', 'Não foi possível resolver o escopo')
    }

    let escopo: EscopoLoja | null
    try {
      escopo = montarEscopoLoja(userId, vinculos)
    } catch (erro) {
      if (erro instanceof ErroEscopoAmbiguo) {
        await auditarNegacao(opcoes, userId, 'conta_ambigua')
        throw proibido('Escopo de conta ambíguo')
      }
      throw erro
    }

    if (!escopo) {
      // Sem vinculo de membro. Antes de negar, tenta a ponte de acesso assistido (operador com
      // consentimento ativo da loja solicitada).
      if (await tentarAssistido(req, reply, userId, solicitada)) return
      // No modo tolerante o usuario ainda vai criar a 1a loja: nao nega, deixa o handler decidir
      // (lista vazia). Conta ambigua acima continua negando nos dois modos.
      if (tolerante) {
        req.escopo = null
        reply.header('cache-control', 'no-store')
        return
      }
      await auditarNegacao(opcoes, userId, 'sem_vinculo_loja')
      throw proibido('Sem acesso a nenhuma loja')
    }

    if (solicitada) {
      if (!escopo.loja_ids.includes(solicitada)) {
        // Loja fora do escopo de membro: ainda pode ser uma sessao assistida (operador com
        // consentimento daquela loja de outra conta).
        if (await tentarAssistido(req, reply, userId, solicitada)) return
        await auditarNegacao(opcoes, userId, 'loja_fora_do_escopo')
        // 404 em vez de 403: nao confirma a existencia de uma loja de outra conta.
        throw naoEncontrado()
      }
      escopo = { ...escopo, loja_ativa: solicitada }
    }

    req.escopo = escopo
    reply.header('cache-control', 'no-store')
  }

  app.decorate('escopoLoja', (req: FastifyRequest, reply: FastifyReply) => resolver(req, reply, false))
  app.decorate('escopoLojaOpcional', (req: FastifyRequest, reply: FastifyReply) =>
    resolver(req, reply, true),
  )

  app.decorate('exigirPapel', (...papeis: PapelMembro[]) => {
    return async (req: FastifyRequest) => {
      const escopo = req.escopo
      if (!escopo || !escopo.loja_ativa) throw proibido('Loja ativa não definida')
      if (!escopoTemPapel(escopo, papeis)) throw proibido()
    }
  })

  // Guarda central do motor de autorizacao. A chave decide o escopo: chave de CONSOLE resolve
  // o papel por `req.operador` (rodar depois de `escopoOperador`); chave de LOJA, pelo papel do
  // membro na loja ativa. Sempre le a grade (cache por processo, TTL + invalidacao ao salvar).
  app.decorate('exigirPermissao', (permissao: Permissao, opcoesGuarda?: OpcoesGuardaPermissao) => {
    const def = definicaoDe(permissao)
    if (!def) throw new Error(`permissão desconhecida: ${permissao}`) // erro de programacao, falha no boot
    const guarda = async (req: FastifyRequest) => {
      await garantirGradeFresca()
      if (def.escopo === 'console') {
        const operador = req.operador
        if (!operador) throw proibido('Escopo de operador ausente')
        if (!operadorPermite(operador.papel, permissao)) throw proibido()
        return
      }
      const escopo = req.escopo
      if (!escopo || !escopo.loja_ativa) {
        if (opcoesGuarda?.lojaAusente === 'obrigatoria') {
          throw regraNegocio('loja_ativa_obrigatoria', 'Informe a loja ativa no header x-loja-id')
        }
        throw proibido('Loja ativa não definida')
      }
      // Sessao assistida (operador com consentimento): SOMENTE leitura. Passa apenas em GET e em
      // permissao de visualizacao (`:ver`); qualquer escrita (`:gerir`/`:operar`/...) e negada, e
      // `dados_sensiveis:revelar` tambem (operador nunca ve telefone/Pix em claro).
      if (req.assistido) {
        if (req.method === 'GET' && permissao.endsWith(':ver')) return
        throw proibido('Acesso assistido e somente leitura')
      }
      const papel = escopo.papel_por_loja[escopo.loja_ativa]
      if (!papel || !papelPermite(papel, permissao)) throw proibido()
    }
    // Etiqueta a guarda com a chave: o gerador do mapa de permissões do front (gen:permissoes) lê daqui.
    return Object.assign(guarda, { permissaoExigida: permissao })
  })
}

async function auditarNegacao(
  opcoes: OpcoesEscopoLoja,
  userId: string,
  motivo: string,
): Promise<void> {
  if (!opcoes.auditoria) return
  await registrarEventoAcesso(opcoes.auditoria, 'login_negado', userId, motivo)
}

export const escopoLojaPlugin = fp(plugin, {
  name: 'whaviso-escopo-loja',
  dependencies: ['whaviso-autenticar'],
})
