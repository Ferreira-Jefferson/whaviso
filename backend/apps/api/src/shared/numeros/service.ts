// Regra de dominio do numero (kernel compartilhado). Sem acesso HTTP aqui; erros de dominio
// via shared/http_errors. Consumido pelas rotas da LOJA e pelas rotas do CONSOLE: a `lojaId`
// SEMPRE chega como parametro (da loja ativa no caso da loja, ou da loja alvo resolvida por
// params/numero no caso do console). O kernel nao conhece escopo nem papel; isso fica nas rotas.
//
// Fluxo de segredo: o token em claro existe SO dentro destas funcoes, o tempo minimo para
// ser cifrado; nunca e devolvido, logado nem persistido em claro. O numero (E.164) so vira
// `numero_hash = sha256(E.164)`; o claro e descartado ao sair do escopo da funcao.
import type { Executor } from '@whaviso/shared/db'
import type { NumeroSaida, NumeroStatusEntrada } from '@whaviso/shared/contracts'
import { criarLogger } from '@whaviso/shared/logger'
import { HttpError, NaoEncontrado } from '../http_errors'
import { sha256Hex } from '../tokens'
import type { Cripto } from './cripto'
import type { MetaOnboarding } from './meta_onboarding'
import { ErroDescoberta, ErroMeta } from './meta_onboarding'
import * as repo from './repo'

export interface DepsNumeros {
  onboarding: MetaOnboarding
  cripto: Cripto
}

const log = criarLogger('numeros')

/** Erro padronizado para qualquer falha de integracao com a Meta (sem vazar detalhe). */
function erroMeta(err: ErroMeta): HttpError {
  // 424 e não 502: o Cloudflare troca todo 5xx da origem pela página dele (sem CORS), e o navegador
  // mostra "sem conexão" no lugar desta mensagem.
  const base = 'Não foi possível concluir com a Meta. Confira o código e os dois IDs, ou gere um código novo, e tente de novo.'
  return new HttpError(424, 'meta_indisponivel', err.detalhe ? `${base} Motivo da Meta: ${err.detalhe}` : base)
}

/** A Meta nao mandou os IDs e o token nao aponta para um unico numero. */
function erroNaoIdentificado(): HttpError {
  return new HttpError(
    422,
    'numero_nao_identificado',
    'Não deu para identificar o número sozinho. Na janela da Meta, toque em "Editar configurações" e escolha o número, ou use o passo a passo manual.',
  )
}

/**
 * Passo `register` do Embedded Signup, BEST-EFFORT. So roda se a porta expoe `registrarNumero`
 * (ha PIN configurado); senao, pula em silencio. Qualquer erro (numero ja registrado, PIN errado,
 * 4xx/5xx, transporte) e ENGOLIDO: apenas registra um aviso com ids/estado (nunca token/pin/
 * telefone, SEC-024) e deixa a conexao seguir. O register NUNCA pode derrubar a conexao do numero.
 */
async function registrarBestEffort(
  deps: DepsNumeros,
  token: string,
  phoneNumberId: string,
  lojaId: string,
): Promise<void> {
  if (!deps.onboarding.registrarNumero) return
  try {
    await deps.onboarding.registrarNumero(token, phoneNumberId)
    log.info({ loja_id: lojaId, passo: 'register' }, 'número registrado na Meta')
  } catch {
    log.warn({ loja_id: lojaId, passo: 'register' }, 'register best-effort falhou; conexão segue')
  }
}

export interface EntradaConectar {
  lojaId: string
  codigo: string
  /** redirect_uri exato do popup do SDK (ver `trocarCodigo`). */
  redirectUri?: string
  /** Ausentes quando o popup nao mandou os IDs: o kernel descobre pelo token. */
  wabaId?: string
  phoneNumberId?: string
}

/**
 * Conecta um numero: troca o code por token, le o telefone, cifra o token, calcula o hash
 * e grava. So grava APOS o sucesso da Meta (sem registro parcial). `phone_number_id`
 * duplicado vira 409 pelo unique (traduzido no handler), sem revelar a loja dona.
 */
export async function conectar(
  exec: Executor,
  deps: DepsNumeros,
  e: EntradaConectar,
): Promise<NumeroSaida> {
  let tokenCifrado: Buffer
  let numeroHash: string
  let verificado: boolean
  let wabaId: string
  let phoneNumberId: string
  try {
    const { token } = await deps.onboarding.trocarCodigo(e.codigo, e.redirectUri)
    if (e.wabaId && e.phoneNumberId) {
      wabaId = e.wabaId
      phoneNumberId = e.phoneNumberId
    } else {
      // Quem ja autorizou o app antes recebe o code sem o aviso do popup com os IDs.
      if (!deps.onboarding.descobrirNumero) throw new ErroDescoberta()
      ;({ wabaId, phoneNumberId } = await deps.onboarding.descobrirNumero(token))
    }
    const tel = await deps.onboarding.lerTelefone(token, phoneNumberId)
    await deps.onboarding.assinarWebhook(token, wabaId)
    // Register best-effort (pulado sem PIN): nunca falha a conexao, por isso roda antes de cifrar.
    await registrarBestEffort(deps, token, phoneNumberId, e.lojaId)
    numeroHash = sha256Hex(tel.numero_e164)
    verificado = tel.verificado
    tokenCifrado = deps.cripto.cifrar(token)
    // token (claro) sai de escopo aqui; nada alem do cifrado segue adiante.
  } catch (err) {
    if (err instanceof ErroDescoberta) throw erroNaoIdentificado()
    if (err instanceof ErroMeta) throw erroMeta(err)
    throw err
  }

  return repo.inserir(exec, {
    lojaId: e.lojaId,
    phoneNumberId,
    wabaId,
    numeroHash,
    tokenCifrado,
    verificado,
  })
}

export interface EntradaAnexar {
  lojaId: string
  wabaId: string
  phoneNumberId: string
  token: string
}

/**
 * Anexa uma WABA que o proprio provedor/operador JA possui, SEM Embedded Signup (nesse caso nao
 * ha `code`: o dono do app nao consegue se auto-onboardar pelo popup, e o fluxo volta vazio).
 * Recebe um access_token de system user com acesso a WABA e segue o mesmo caminho do `conectar`,
 * so que sem o `trocarCodigo`: le o telefone, assina o webhook, registra (best-effort), cifra o
 * token e grava. Mesmas garantias de segredo (token so em claro aqui dentro, nunca devolvido/
 * logado/persistido em claro) e de atomicidade (so grava apos sucesso da Meta).
 */
export async function anexar(
  exec: Executor,
  deps: DepsNumeros,
  e: EntradaAnexar,
): Promise<NumeroSaida> {
  let tokenCifrado: Buffer
  let numeroHash: string
  let verificado: boolean
  try {
    const tel = await deps.onboarding.lerTelefone(e.token, e.phoneNumberId)
    await deps.onboarding.assinarWebhook(e.token, e.wabaId)
    // Register best-effort (pulado sem PIN): nunca falha a conexao, por isso roda antes de cifrar.
    await registrarBestEffort(deps, e.token, e.phoneNumberId, e.lojaId)
    numeroHash = sha256Hex(tel.numero_e164)
    verificado = tel.verificado
    tokenCifrado = deps.cripto.cifrar(e.token)
    // token (claro) sai de escopo aqui; nada alem do cifrado segue adiante.
  } catch (err) {
    if (err instanceof ErroMeta) throw erroMeta(err)
    throw err
  }

  return repo.inserir(exec, {
    lojaId: e.lojaId,
    phoneNumberId: e.phoneNumberId,
    wabaId: e.wabaId,
    numeroHash,
    tokenCifrado,
    verificado,
  })
}

/** Lista os numeros da loja. */
export async function listar(exec: Executor, lojaId: string): Promise<NumeroSaida[]> {
  return repo.listarPorLoja(exec, lojaId)
}

/** Detalhe de um numero da loja; 404 fora do escopo (nao confirma existencia). */
export async function detalhar(
  exec: Executor,
  lojaId: string,
  id: string,
): Promise<NumeroSaida> {
  const numero = await repo.buscarPorId(exec, id, lojaId)
  if (!numero) throw new NaoEncontrado('Número não encontrado')
  return numero
}

const STATUS_POR_ACAO = {
  pausar: 'pausado',
  reativar: 'conectado',
  remover: 'removido',
} as const

/** Pausa, reativa ou remove (sem DELETE). Remover zera o token cifrado. */
export async function mudarStatus(
  exec: Executor,
  lojaId: string,
  id: string,
  acao: NumeroStatusEntrada['acao'],
  pausa?: { motivo?: string | null; userId?: string | null },
): Promise<NumeroSaida> {
  const status = STATUS_POR_ACAO[acao]
  const dadosPausa = acao === 'pausar'
    ? { motivo: pausa?.motivo?.trim() || null, userId: pausa?.userId ?? null }
    : null
  const atualizado = await repo.atualizarStatus(exec, id, lojaId, status, acao === 'remover', dadosPausa)
  if (!atualizado) throw new NaoEncontrado('Número não encontrado')
  return atualizado
}

/** Reconecta (rotaciona o token) pelo mesmo fluxo de code, substituindo `token_cifrado`. */
export async function reconectar(
  exec: Executor,
  deps: DepsNumeros,
  lojaId: string,
  id: string,
  codigo: string,
  redirectUri?: string,
): Promise<NumeroSaida> {
  const atual = await repo.buscarPorId(exec, id, lojaId)
  if (!atual) throw new NaoEncontrado('Número não encontrado')

  let tokenCifrado: Buffer
  let numeroHash: string
  let verificado: boolean
  try {
    const { token } = await deps.onboarding.trocarCodigo(codigo, redirectUri)
    const tel = await deps.onboarding.lerTelefone(token, atual.phone_number_id)
    await deps.onboarding.assinarWebhook(token, atual.waba_id)
    // Register best-effort tambem na rotacao do token (pulado sem PIN; nunca falha a reconexao).
    await registrarBestEffort(deps, token, atual.phone_number_id, lojaId)
    numeroHash = sha256Hex(tel.numero_e164)
    verificado = tel.verificado
    tokenCifrado = deps.cripto.cifrar(token)
  } catch (err) {
    if (err instanceof ErroMeta) throw erroMeta(err)
    throw err
  }

  const trocado = await repo.trocarToken(exec, id, lojaId, tokenCifrado, numeroHash, verificado)
  if (!trocado) throw new NaoEncontrado('Número não encontrado')
  return trocado
}

/**
 * Resolve a loja dona de um numero (uso do CONSOLE, global). 404 se o numero nao existe.
 * Nao verifica escopo: a rota ja passou por `escopoOperador` + permissao de console.
 */
export async function resolverLoja(exec: Executor, id: string): Promise<string> {
  const lojaId = await repo.lojaDoNumero(exec, id)
  if (!lojaId) throw new NaoEncontrado('Número não encontrado')
  return lojaId
}

/** Garante que a loja alvo existe (uso do CONSOLE); 404 caso contrario. */
export async function garantirLoja(exec: Executor, lojaId: string): Promise<void> {
  if (!(await repo.lojaExiste(exec, lojaId))) throw new NaoEncontrado('Loja não encontrada')
}
