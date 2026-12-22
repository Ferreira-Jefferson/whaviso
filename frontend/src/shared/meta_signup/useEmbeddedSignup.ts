// Embedded Signup da Meta (WhatsApp Cloud API) pelo popup oficial do SDK do Facebook.
// Substitui o formulario manual (code + phone_number_id + waba_id colados a mao): o popup
// devolve esses valores automaticamente. Modulo compartilhado (shared), importavel por qualquer
// modulo. O `code` e sensivel (SEC-020): NUNCA e logado aqui, nem tokens.
//
// Dois canais de retorno do fluxo, por isso o cuidado:
//   - o `code` chega no callback do FB.login (response.authResponse.code);
//   - o waba_id e o phone_number_id chegam por postMessage (evento WA_EMBEDDED_SIGNUP/FINISH),
//     com checagem ESTRITA de origem (apenas www/web.facebook.com).
import { useCallback, useRef, useState } from 'react'

// Identificadores PUBLICOS do app Whaviso na Meta (nao sao segredo; o segredo e so no backend).
// A versao do Graph deve bater com a META_API_VERSION do backend (ver frontend/.env.example).
const APP_ID = import.meta.env.VITE_META_APP_ID
const CONFIG_ID = import.meta.env.VITE_META_CONFIG_ID
const GRAPH_VERSION = import.meta.env.VITE_META_GRAPH_VERSION

/** True so quando TODAS as VITE_META_* estao presentes; senao a UI cai no modo manual. */
export const META_CONFIGURADO = Boolean(APP_ID && CONFIG_ID && GRAPH_VERSION)

const SCRIPT_ID = 'facebook-jssdk'
const SDK_SRC = 'https://connect.facebook.net/pt_BR/sdk.js'
const ORIGENS_META = ['https://www.facebook.com', 'https://web.facebook.com']

// Sem resposta, o dono nunca pode ficar preso em "Carregando": o SDK que não carrega (bloqueador,
// sem internet, página em http) e a janela que fecha sem avisar acabam em mensagem clara.
const LIMITE_SDK_MS = 15_000
const LIMITE_LOGIN_MS = 180_000
// A janela que nunca abriu (popup bloqueado, SDK sem efeito em http) não pode deixar o dono 3 minutos
// esperando: sem sinal de que ela abriu, o aviso vem em 20 s (patricia-r7v-13).
const LIMITE_ABRIR_MS = 20_000
// Popup fechado à mão sem nenhum retorno da Meta: depois dessa folga (o callback pode chegar logo
// após o fechamento), a espera acaba em vez de seguir até o limite de 3 minutos.
const VIGIA_POPUP_MS = 1_000
const FOLGA_POPUP_FECHADO_MS = 3_000
// Tempo para o aviso com os IDs chegar depois do callback do login, antes de seguir só com o código.
const ESPERA_IDS_MS = 2_000
export const MSG_SDK_FALHOU =
  'Não deu para abrir a janela da Meta. Confira a internet, desligue bloqueadores de anúncio e tente de novo, ou use o passo a passo manual.'
export const MSG_LOGIN_DEMOROU =
  'A janela da Meta não respondeu. Feche a janela da Meta e tente de novo, ou use o passo a passo manual.'
export const MSG_JANELA_NAO_ABRIU =
  'A janela da Meta não abriu. Libere pop-ups para este site e tente de novo, ou use o passo a passo manual.'
export const MSG_JANELA_FECHADA =
  'A janela da Meta foi fechada antes de terminar. Toque em Tentar de novo, ou use o passo a passo manual.'
/** Erro lançado quando o dono cancela de propósito: a tela não mostra mensagem. */
export class ConexaoCanceladaError extends Error {
  constructor() {
    super('Conexão cancelada.')
    this.name = 'ConexaoCanceladaError'
  }
}

export interface ResultadoSignup {
  codigo: string
  /**
   * redirect_uri que o SDK pôs na URL do popup (o xd_arbiter da Meta). A troca do code no servidor
   * precisa do valor idêntico, senão a Meta recusa com o erro 36008.
   */
  redirect_uri?: string
  /** Ausentes quando a Meta não manda o aviso do popup: a api descobre pelo token. */
  phone_number_id?: string
  waba_id?: string
}

// ---- Tipos minimos do SDK do Facebook (window.FB), sem `any` solto ----

interface FbLoginResponse {
  authResponse?: { code?: string } | null
  status?: string
}

interface FbLoginOptions {
  config_id: string
  response_type: 'code'
  override_default_response_type: boolean
  extras: {
    setup: Record<string, unknown>
    featureType?: string
    sessionInfoVersion?: string
  }
}

interface FbSdk {
  init(params: { appId: string; version: string; autoLogAppEvents?: boolean; xfbml?: boolean }): void
  login(callback: (response: FbLoginResponse) => void, options: FbLoginOptions): void
}

declare global {
  interface Window {
    FB?: FbSdk
    fbAsyncInit?: () => void
  }
}

// Formato das mensagens que o fluxo de Embedded Signup emite por postMessage.
interface SignupMessage {
  type?: string
  event?: string
  data?: {
    waba_id?: string
    phone_number_id?: string
    current_step?: string
    error_message?: string
  }
}

// Carrega o SDK uma unica vez, de forma preguicosa, e faz FB.init. Reaproveita a mesma Promise
// entre chamadas concorrentes; em caso de falha, zera para permitir nova tentativa.
let sdkPromise: Promise<FbSdk> | null = null

function iniciar(fb: FbSdk): FbSdk {
  fb.init({ appId: APP_ID, version: GRAPH_VERSION, autoLogAppEvents: true, xfbml: false })
  return fb
}

function carregarSdk(): Promise<FbSdk> {
  if (sdkPromise) return sdkPromise
  sdkPromise = new Promise<FbSdk>((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      reject(new Error('A conexão pela Meta não está disponível neste ambiente.'))
      return
    }
    if (window.FB) {
      resolve(iniciar(window.FB))
      return
    }
    window.fbAsyncInit = () => {
      if (!window.FB) {
        reject(new Error('Não foi possível iniciar o SDK da Meta.'))
        return
      }
      resolve(iniciar(window.FB))
    }
    // Se o script ja esta na pagina, o fbAsyncInit acima sera disparado quando carregar.
    if (document.getElementById(SCRIPT_ID)) return
    const js = document.createElement('script')
    js.id = SCRIPT_ID
    js.src = SDK_SRC
    js.async = true
    js.defer = true
    js.crossOrigin = 'anonymous'
    js.onerror = () => reject(new Error('Não foi possível carregar o SDK da Meta.'))
    document.head.appendChild(js)
  }).catch((erro: unknown) => {
    sdkPromise = null
    throw erro
  })
  return sdkPromise
}

/**
 * Hook do Embedded Signup. Retorna:
 *  - `disponivel`: false quando faltar qualquer VITE_META_* (a UI usa o modo manual).
 *  - `carregando`: true enquanto o SDK carrega e o popup esta aberto.
 *  - `lancar()`: abre o popup e resolve com { codigo, phone_number_id, waba_id }; rejeita com
 *    mensagem clara em cancelamento, erro da Meta ou se os identificadores nao vierem.
 */
/** Lê o redirect_uri da URL do diálogo da Meta, sem mudar nenhum caractere do valor. */
export function lerRedirectUri(url: string | URL | undefined): string | undefined {
  if (!url) return undefined
  try {
    const u = new URL(String(url), window.location.href)
    if (!u.hostname.endsWith('facebook.com')) return undefined
    return u.searchParams.get('redirect_uri') ?? undefined
  } catch {
    return undefined
  }
}

export function useEmbeddedSignup() {
  const [carregando, setCarregando] = useState(false)
  // Interrompe a tentativa em andamento (Cancelar, fechar a janela, voltar ao manual).
  const interromper = useRef<(() => void) | null>(null)

  const cancelar = useCallback(() => {
    interromper.current?.()
  }, [])

  const lancar = useCallback(async (): Promise<ResultadoSignup> => {
    if (!META_CONFIGURADO) {
      throw new Error('A conexão pela Meta não está configurada. Use o passo a passo manual.')
    }
    // O login da Meta só funciona em https (ou localhost): em http a janela nunca responde.
    if (
      typeof window !== 'undefined' &&
      window.location.protocol !== 'https:' &&
      !['localhost', '127.0.0.1'].includes(window.location.hostname)
    ) {
      throw new Error('A Meta só abre a janela em endereço seguro (https). Use o passo a passo manual.')
    }
    setCarregando(true)
    let timer: ReturnType<typeof setTimeout> | undefined
    // Popup que o SDK abriu: o app fecha ao terminar a tentativa (Cancelar, erro ou limite de tempo),
    // senão a janela da Meta fica solta na tela (patricia-r10-p3-cancelar-meta).
    let popup = null as Window | null
    const aborto = new Promise<never>((_, reject) => {
      interromper.current = () => reject(new ConexaoCanceladaError())
    })
    // Evita "unhandled rejection" quando a tentativa termina antes do cancelamento.
    aborto.catch(() => {})
    try {
      const fb = await Promise.race([
        carregarSdk(),
        aborto,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            sdkPromise = null
            reject(new Error(MSG_SDK_FALHOU))
          }, LIMITE_SDK_MS)
        }),
      ])
      clearTimeout(timer)
      const login = new Promise<ResultadoSignup>((resolve, reject) => {
        // waba_id e phone_number_id chegam por postMessage, nao no retorno do FB.login.
        const infoSessao: { waba_id: string | null; phone_number_id: string | null } = {
          waba_id: null,
          phone_number_id: null,
        }

        // Sinal de que a janela da Meta abriu: a página perde o foco ou a Meta manda mensagem.
        let abriu = false
        const marcarAbriu = () => {
          abriu = true
        }

        function limpar() {
          window.removeEventListener('message', aoReceberMensagem)
          window.removeEventListener('blur', marcarAbriu)
          clearTimeout(timerAbrir)
          clearInterval(vigiaPopup)
        }

        // Popup que o app abriu e o dono fechou sem a Meta responder: libera a tela em poucos segundos.
        let fechadoDesde: number | null = null
        const vigiaPopup = setInterval(() => {
          let fechado = false
          try {
            fechado = popup?.closed === true
          } catch {
            fechado = false
          }
          if (!fechado) {
            fechadoDesde = null
            return
          }
          fechadoDesde ??= Date.now()
          if (Date.now() - fechadoDesde >= FOLGA_POPUP_FECHADO_MS) {
            limpar()
            reject(new Error(MSG_JANELA_FECHADA))
          }
        }, VIGIA_POPUP_MS)

        const timerAbrir = setTimeout(() => {
          if (abriu) return
          limpar()
          reject(new Error(MSG_JANELA_NAO_ABRIU))
        }, LIMITE_ABRIR_MS)

        function aoReceberMensagem(event: MessageEvent) {
          // Checagem estrita de origem: so aceitamos mensagens do proprio fluxo da Meta.
          if (!ORIGENS_META.includes(event.origin)) return
          abriu = true
          if (typeof event.data !== 'string') return
          let payload: SignupMessage
          try {
            payload = JSON.parse(event.data) as SignupMessage
          } catch {
            return
          }
          if (payload.type !== 'WA_EMBEDDED_SIGNUP') return

          if (payload.event === 'FINISH') {
            infoSessao.waba_id = payload.data?.waba_id ?? null
            infoSessao.phone_number_id = payload.data?.phone_number_id ?? null
          } else if (payload.event === 'CANCEL') {
            limpar()
            reject(new Error('Conexão cancelada antes de concluir.'))
          } else if (payload.event === 'ERROR') {
            limpar()
            reject(new Error('A Meta retornou um erro durante a conexão. Tente de novo.'))
          }
        }

        window.addEventListener('message', aoReceberMensagem)
        window.addEventListener('blur', marcarAbriu)

        // O SDK abre o popup com window.open; lemos dali o redirect_uri exato do diálogo.
        let redirectUri: string | undefined
        const abrirOriginal = window.open
        window.open = function (this: Window, ...args: Parameters<typeof window.open>) {
          redirectUri = lerRedirectUri(args[0]) ?? redirectUri
          const aberta = abrirOriginal.apply(this, args)
          if (aberta) popup = aberta
          return aberta
        } as typeof window.open

        try {
        fb.login(
          (response) => {
            const codigo = response?.authResponse?.code
            if (!codigo) {
              limpar()
              reject(new Error('Não foi possível concluir o login com a Meta.'))
              return
            }
            const concluir = () => {
              limpar()
              // Sem o aviso do popup (quem já autorizou o app antes), segue só com o código:
              // a api descobre o número pelo token.
              resolve({
                codigo,
                redirect_uri: redirectUri,
                phone_number_id: infoSessao.phone_number_id ?? undefined,
                waba_id: infoSessao.waba_id ?? undefined,
              })
            }
            if (infoSessao.phone_number_id && infoSessao.waba_id) {
              concluir()
              return
            }
            // O aviso com os IDs pode chegar logo depois do callback: espera um instante.
            setTimeout(concluir, ESPERA_IDS_MS)
          },
          {
            config_id: CONFIG_ID,
            response_type: 'code',
            override_default_response_type: true,
            extras: { setup: {} },
          },
        )
        } finally {
          window.open = abrirOriginal
        }
      })
      return await Promise.race([
        login,
        aborto,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(MSG_LOGIN_DEMOROU)), LIMITE_LOGIN_MS)
        }),
      ])
    } finally {
      clearTimeout(timer)
      try {
        if (popup && !popup.closed) popup.close()
      } catch {
        // Janela de outra origem pode recusar o acesso: nada a fazer.
      }
      interromper.current = null
      setCarregando(false)
    }
  }, [])

  return { disponivel: META_CONFIGURADO, carregando, lancar, cancelar }
}
