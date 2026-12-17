// Porta de onboarding da Meta (Embedded Signup), kernel compartilhado de numero.
//
// Decisao (spec Notas): a api NAO importa o `zap`. O envio de mensagem continua exclusivo
// do `ClienteWhats` no `zap`; aqui ha uma porta minima e propria do fluxo de cadastro
// (trocar codigo, ler telefone, assinar webhook). Quando F2 definir um contrato comum,
// migrar a implementacao sem mudar as rotas.
//
// Este arquivo e o lar definitivo da porta: tanto as rotas da LOJA (`modules/numeros_whatsapp`)
// quanto as rotas do CONSOLE (`modules/plataforma_numeros`) consomem este kernel. Nenhum modulo
// e dono da tabela nem da porta: o kernel e.
//
// SEC-070 (SSRF): host FIXO `graph.facebook.com`, sem seguir redirect (`redirect: 'error'`),
// timeout curto. A URL e sempre construida sobre o host fixo e reconferida antes de sair.
//
// Versao do Graph: configuravel por `META_API_VERSION` (lida em config.ts, DEFAULT `v23.0`,
// alinhada ao zap). A versao NUNCA entra crua no path: e validada contra um formato fixo
// (`/^v\d+\.\d+$/`) para nao permitir injecao de segmento na URL.
//
// Passo `register` (opcional): o Embedded Signup pode exigir registrar o numero com um PIN de
// verificacao em duas etapas antes de enviar. O passo so existe quando ha um PIN valido
// (`META_REGISTER_PIN`, 6 digitos); sem ele o metodo `registrarNumero` fica AUSENTE (undefined)
// e o service pula o passo, preservando o comportamento atual. O register e sempre best-effort
// no service: falha dele nunca derruba a conexao do numero.

const HOST_META = 'graph.facebook.com'
const VERSAO_GRAPH_PADRAO = 'v23.0'
const FORMATO_VERSAO = /^v\d+\.\d+$/
const FORMATO_PIN = /^\d{6}$/
const TIMEOUT_PADRAO_MS = 8000

export interface TokenMeta {
  token: string
}
export interface TelefoneMeta {
  numero_e164: string
  verificado: boolean
}
export interface NumeroDescoberto {
  wabaId: string
  phoneNumberId: string
}

/** Porta minima de cadastro. O `zap` tem a sua propria interface de envio. */
export interface MetaOnboarding {
  /**
   * Troca o `code` do Embedded Signup por um token de acesso de negocio. `redirectUri` e o valor
   * exato que o popup do SDK usou; a Meta recusa a troca (36008) se ele nao bater byte a byte.
   */
  trocarCodigo(codigo: string, redirectUri?: string): Promise<TokenMeta>
  /**
   * Descobre a WABA e o `phone_number_id` pelo token, quando o popup nao mandou os IDs (quem ja
   * autorizou o app antes). Soma os numeros de todas as WABAs do token e so devolve se o total
   * for UM; senao lanca
   * `ErroDescoberta`. OPCIONAL na porta: sem ele, o service trata como nao identificado.
   */
  descobrirNumero?(token: string): Promise<NumeroDescoberto>
  /** Le o telefone (E.164) e o status de verificacao de um `phone_number_id`. */
  lerTelefone(token: string, phoneNumberId: string): Promise<TelefoneMeta>
  /** Assina a WABA no webhook da plataforma (idempotente do lado da Meta). */
  assinarWebhook(token: string, wabaId: string): Promise<void>
  /**
   * Registra o numero na Cloud API com o PIN de verificacao em duas etapas. OPCIONAL: so existe
   * quando ha um PIN configurado (`META_REGISTER_PIN`); ausente, o passo e pulado. Best-effort:
   * o service envolve a chamada em try/catch e segue mesmo se falhar (numero ja registrado, etc.).
   */
  registrarNumero?(token: string, phoneNumberId: string): Promise<void>
}

/** Erro do provedor; mensagem generica, nunca inclui token nem codigo. */
export class ErroMeta extends Error {
  /** Motivo curto devolvido pela Meta (sem segredo), seguro para mostrar ao dono da loja. */
  readonly detalhe?: string
  constructor(message = 'falha na integração com a Meta', detalhe?: string) {
    super(message)
    this.name = 'ErroMeta'
    this.detalhe = detalhe
  }
}

/** Lê `error.message` e os códigos do corpo de erro da Meta. Tira tokens e limita o tamanho. */
async function detalheDaMeta(res: Response): Promise<string | undefined> {
  try {
    const corpo = (await res.json()) as { error?: { message?: unknown; code?: unknown; error_subcode?: unknown } }
    const msg = typeof corpo.error?.message === 'string' ? corpo.error.message : ''
    if (!msg) return `HTTP ${res.status}`
    const codigos = [corpo.error?.code, corpo.error?.error_subcode].filter((c) => typeof c === 'number').join('/')
    const limpa = msg.replace(/[A-Za-z0-9_|-]{24,}/g, '…').slice(0, 200)
    return `${limpa}${codigos ? ` (código ${codigos})` : ''}`
  } catch {
    return `HTTP ${res.status}`
  }
}

/** Nao deu para achar um unico numero pelo token (zero ou varias WABAs/numeros). */
export class ErroDescoberta extends ErroMeta {
  constructor() {
    super('número não identificado pelo token')
    this.name = 'ErroDescoberta'
  }
}

// A porta e, por natureza, o cliente HTTP do onboarding (equivalente ao `ClienteWhats` do
// zap). Usa `globalThis.fetch` com host fixo + `redirect:'error'`; a trava de SSRF e o host
// allowlisted, nao a proibicao do transporte. Injetavel nos testes.
type FetchFn = typeof globalThis.fetch

export interface OpcoesMetaHttp {
  appId: string
  appSecret: string
  /** Versao do Graph (ex.: `v23.0`); padrao `v23.0`. Validada contra `/^v\d+\.\d+$/`. */
  versao?: string
  /** PIN (6 digitos) do passo `register`. Presente e valido => expoe `registrarNumero`. */
  registerPin?: string
  /** Origem do app (ex.: https://whaviso.com), 3a variante de redirect_uri na troca do code. */
  redirectUri?: string
  /** Injetavel p/ teste; padrao: fetch global. */
  fetchFn?: FetchFn
  timeoutMs?: number
}

/** Monta uma URL garantidamente no host fixo da Meta; rejeita qualquer outro host. */
function urlMeta(versao: string, caminho: string, params?: Record<string, string>): URL {
  const url = new URL(`https://${HOST_META}/${versao}/${caminho}`)
  if (url.host !== HOST_META) throw new ErroMeta('host não permitido')
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v)
  return url
}

async function pedir(
  fetchFn: FetchFn,
  url: URL,
  token: string | null,
  timeoutMs: number,
): Promise<unknown> {
  // Reconfere o host imediatamente antes de sair (defesa em profundidade, SEC-070).
  if (url.host !== HOST_META) throw new ErroMeta('host não permitido')
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  let res: Response
  try {
    res = await fetchFn(url, {
      method: 'GET',
      redirect: 'error', // nunca segue redirect (p/ 169.254.169.254, localhost, etc.)
      signal: ctrl.signal,
      // pt-BR: sem isso a Meta escolhe o idioma da mensagem de erro pelo IP do servidor.
      headers: token ? { authorization: `Bearer ${token}`, 'accept-language': 'pt-BR' } : { 'accept-language': 'pt-BR' },
    })
  } catch {
    // Timeout, abort, erro de rede OU redirect barrado por `redirect: 'error'`.
    throw new ErroMeta('falha de transporte com a Meta')
  } finally {
    clearTimeout(t)
  }
  if (!res.ok) throw new ErroMeta('resposta de erro da Meta', await detalheDaMeta(res))
  try {
    return (await res.json()) as unknown
  } catch {
    throw new ErroMeta('resposta inválida da Meta')
  }
}

/** POST autenticado no host fixo; mesmo guarda de host/redirect/timeout do GET (SEC-070). */
async function postar(
  fetchFn: FetchFn,
  url: URL,
  token: string,
  timeoutMs: number,
  corpoJson?: unknown,
): Promise<void> {
  // Reconfere o host imediatamente antes de sair (defesa em profundidade, SEC-070).
  if (url.host !== HOST_META) throw new ErroMeta('host não permitido')
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  const headers: Record<string, string> = { authorization: `Bearer ${token}`, 'accept-language': 'pt-BR' }
  let body: string | undefined
  if (corpoJson !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(corpoJson)
  }
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      redirect: 'error', // nunca segue redirect (p/ 169.254.169.254, localhost, etc.)
      signal: ctrl.signal,
      headers,
      body,
    })
    if (!res.ok) throw new ErroMeta('resposta de erro da Meta', await detalheDaMeta(res))
  } catch (e) {
    if (e instanceof ErroMeta) throw e
    throw new ErroMeta('falha de transporte com a Meta')
  } finally {
    clearTimeout(t)
  }
}

/** Implementacao HTTP real contra `graph.facebook.com`. */
/**
 * So aceita redirect_uri https da Meta (*.facebook.com) ou da origem do proprio app. Assim o
 * cliente nao usa a api para mandar um valor arbitrario a Meta.
 */
export function redirectUriAceito(uri: string, urlApp?: string): boolean {
  let u: URL
  try {
    u = new URL(uri)
  } catch {
    return false
  }
  if (u.protocol !== 'https:' || uri.length > 2048) return false
  if (u.hostname === 'facebook.com' || u.hostname.endsWith('.facebook.com')) return true
  return Boolean(urlApp) && u.origin === new URL(urlApp as string).origin
}

export function criarMetaOnboardingHttp(opcoes: OpcoesMetaHttp): MetaOnboarding {
  const fetchFn = opcoes.fetchFn ?? globalThis.fetch
  const timeoutMs = opcoes.timeoutMs ?? TIMEOUT_PADRAO_MS
  const versao = opcoes.versao ?? VERSAO_GRAPH_PADRAO
  // Valida a versao antes de qualquer uso: ela entra no PATH da URL, nunca pode ser arbitraria.
  if (!FORMATO_VERSAO.test(versao)) throw new ErroMeta('versão do Graph inválida')
  // PIN opcional: se vier, tem que ser 6 digitos; invalido e rejeitado (nao vira register silencioso).
  const pin = opcoes.registerPin
  if (pin !== undefined && !FORMATO_PIN.test(pin)) throw new ErroMeta('PIN de registro inválido')

  const porta: MetaOnboarding = {
    async trocarCodigo(codigo, redirectUri) {
      // O code do popup do SDK JS fica ligado ao redirect_uri do dialogo (o xd_arbiter da Meta,
      // com query e fragmento). A troca precisa desse valor identico, senao a Meta da 36008.
      // Sem ele, tenta sem o parametro e com a origem do app (fluxos sem o SDK).
      const variantes: Array<Record<string, string>> = []
      if (redirectUri && redirectUriAceito(redirectUri, opcoes.redirectUri)) {
        variantes.push({ redirect_uri: redirectUri })
      }
      variantes.push({})
      if (opcoes.redirectUri) variantes.push({ redirect_uri: `${new URL(opcoes.redirectUri).origin}/` })
      let ultimo: unknown
      for (const extra of variantes) {
        const url = urlMeta(versao, 'oauth/access_token', {
          client_id: opcoes.appId,
          client_secret: opcoes.appSecret,
          code: codigo,
          ...extra,
        })
        try {
          const corpo = await pedir(fetchFn, url, null, timeoutMs)
          const token = (corpo as { access_token?: unknown }).access_token
          if (typeof token !== 'string' || token.length === 0) {
            throw new ErroMeta('token ausente na resposta da Meta')
          }
          return { token }
        } catch (e) {
          ultimo = e
          // 36008: redirect_uri diferente; 191: dominio do redirect_uri recusado (ex.: URI vazia).
          if (!(e instanceof ErroMeta) || !/\b(36008|191)\b/.test(e.detalhe ?? '')) throw e
        }
      }
      // O ID do app e publico; ajuda a ver se o servidor usa o mesmo app que gerou o code.
      if (ultimo instanceof ErroMeta) throw new ErroMeta(ultimo.message, `${ultimo.detalhe ?? ''} [app do servidor: ${opcoes.appId}]`)
      throw ultimo
    },
    async descobrirNumero(token) {
      // O `debug_token` lista as WABAs que o token alcanca (granular_scopes). Autentica com o
      // token do APP (`id|segredo`); o token do usuario vai so como `input_token`.
      const urlDebug = urlMeta(versao, 'debug_token', { input_token: token })
      const debug = await pedir(fetchFn, urlDebug, `${opcoes.appId}|${opcoes.appSecret}`, timeoutMs)
      const escopos = (debug as { data?: { granular_scopes?: unknown } }).data?.granular_scopes
      const wabas = new Set<string>()
      if (Array.isArray(escopos)) {
        for (const item of escopos as Array<{ scope?: unknown; target_ids?: unknown }>) {
          if (item.scope !== 'whatsapp_business_management' || !Array.isArray(item.target_ids)) continue
          for (const id of item.target_ids) if (typeof id === 'string' && id) wabas.add(id)
        }
      }
      // O dono pode dar acesso a mais de uma WABA (ex.: uma criada vazia numa tentativa anterior).
      // Soma os numeros de todas e so conecta quando o total e UM: com dois ou mais, nao chuta.
      if (wabas.size === 0 || wabas.size > 10) throw new ErroDescoberta()
      const achados: NumeroDescoberto[] = []
      for (const wabaId of wabas) {
        const urlNumeros = urlMeta(versao, `${encodeURIComponent(wabaId)}/phone_numbers`, { fields: 'id' })
        const lista = (await pedir(fetchFn, urlNumeros, token, timeoutMs)) as { data?: unknown }
        if (!Array.isArray(lista.data)) continue
        for (const n of lista.data as Array<{ id?: unknown }>) {
          if (typeof n.id === 'string' && n.id) achados.push({ wabaId, phoneNumberId: n.id })
        }
        if (achados.length > 1) throw new ErroDescoberta()
      }
      if (achados.length !== 1) throw new ErroDescoberta()
      return achados[0]!
    },
    async lerTelefone(token, phoneNumberId) {
      const url = urlMeta(versao, encodeURIComponent(phoneNumberId), {
        fields: 'display_phone_number,verified_name,code_verification_status',
      })
      const corpo = await pedir(fetchFn, url, token, timeoutMs)
      const c = corpo as { display_phone_number?: unknown; code_verification_status?: unknown }
      if (typeof c.display_phone_number !== 'string') {
        throw new ErroMeta('telefone ausente na resposta da Meta')
      }
      return {
        numero_e164: normalizarE164(c.display_phone_number),
        verificado: c.code_verification_status === 'VERIFIED',
      }
    },
    async assinarWebhook(token, wabaId) {
      const url = urlMeta(versao, `${encodeURIComponent(wabaId)}/subscribed_apps`)
      await postar(fetchFn, url, token, timeoutMs)
    },
  }

  // So expoe o passo `register` quando ha PIN valido; sem ele o metodo fica ausente (undefined)
  // e o service pula o passo, preservando o comportamento atual.
  if (pin !== undefined) {
    porta.registrarNumero = async (token, phoneNumberId) => {
      const url = urlMeta(versao, `${encodeURIComponent(phoneNumberId)}/register`)
      await postar(fetchFn, url, token, timeoutMs, { messaging_product: 'whatsapp', pin })
    }
  }

  return porta
}

/** Normaliza para E.164 so com digitos e `+` inicial (remove espacos/hifens da Meta). */
function normalizarE164(bruto: string): string {
  const digitos = bruto.replace(/[^\d]/g, '')
  return `+${digitos}`
}
