// Toast: aviso curto e temporário no rodapé da tela (ex.: "Combinado enviado"), fora do
// fluxo do formulário. Mesmo padrão de contexto de `shared/auth` (createContext + hook
// que exige o Provider). Portal fixo no body (páginas vivem
// dentro de um `.animate-rise` com `transform`, que vira bloco de contenção do
// `position: fixed`). `aria-live="polite"` para leitores de tela anunciarem sem
// interromper o que está sendo lido. Auto-dismiss configurável por chamada.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
// O aviso muda de casa sozinho: vai para dentro da janela aberta (ver ToastProvider).
// eslint-disable-next-line no-restricted-imports
import { createPortal } from 'react-dom'
import { cn } from './cn'
import { aoMudarJanela, janelaDoTopo } from './janela_topo'

export type ToastTom = 'info' | 'sucesso' | 'atencao' | 'erro'

// Mesma paleta do Banner.tsx (tons reaproveitados para consistência visual).
const TONS: Record<ToastTom, string> = {
  info: 'bg-salvia-claro text-salvia border-salvia/20',
  sucesso: 'bg-folha-claro text-folha-texto border-folha/20',
  atencao: 'bg-ambar-claro text-ambar-texto border-ambar/20',
  erro: 'bg-ambar-claro text-barro-texto border-barro/20',
}

const DURACAO_PADRAO_MS = 4000
// Com botão, o aviso fica mais tempo: quem quer desfazer precisa de tempo para clicar.
const DURACAO_COM_ACAO_MS = 8000

interface ToastItem {
  id: number
  mensagem: string
  tom: ToastTom
  acao?: ToastAcao
}

/** Botão do aviso, como o "Desfazer" de uma ação reversível. */
export interface ToastAcao {
  rotulo: string
  aoClicar: () => void
}

export interface MostrarToastOpcoes {
  tom?: ToastTom
  /** Tempo até o auto-dismiss, em ms. */
  duracaoMs?: number
  /** Botão no aviso (ex.: Desfazer). Clicar chama aoClicar e fecha o aviso. */
  acao?: ToastAcao
}

export interface ToastState {
  mostrarToast: (mensagem: string, opcoes?: MostrarToastOpcoes) => void
}

const ToastContext = createContext<ToastState | null>(null)

// Único arquivo novo previsto para o toast (plano): context, hook e provider ficam juntos
// aqui, ao contrário do padrão de shared/auth (context.ts/hooks.ts/AuthProvider.tsx
// separados). O aviso do react-refresh é só sobre fast refresh em dev, não um erro.
// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastState {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast deve ser usado dentro de <ToastProvider>.')
  }
  return ctx
}

/**
 * @peca ToastProvider
 * @use Já está em app/providers. Numa tela, chame useToast().mostrarToast.
 * @nao Não monte outro. Aviso fixo: Banner.
 * @exemplo <ToastProvider><App /></ToastProvider>
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ToastItem[]>([])
  const proximoId = useRef(0)
  const caixa = useRef<HTMLDivElement>(null)
  // Onde o aviso mora. Um <dialog> modal torna inerte (sem clique nem foco) tudo o que está fora dele,
  // inclusive um popover da camada superior. Com um modal aberto, o aviso vai para dentro do que está no topo.
  const [alvo, setAlvo] = useState<HTMLElement | null>(null)

  // O <dialog> modal fica na camada superior e cobriria o aviso (e o Desfazer). O popover manual
  // entra na mesma camada, por cima: reabre a cada aviso novo e a cada troca de casa.
  useEffect(() => {
    const el = caixa.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null
    // O diálogo que hospedava o aviso saiu da tela no mesmo passo (ex.: criar e abrir o editor): o aviso
    // volta para o body. showPopover num elemento solto lança erro e derruba a tela.
    if (alvo && !alvo.isConnected) {
      setAlvo(janelaDoTopo())
      return
    }
    if (!el?.showPopover || itens.length === 0) return
    try {
      el.hidePopover?.()
    } catch {
      // já estava fechado
    }
    el.showPopover()
  }, [itens.length, alvo])

  // Enquanto há aviso na tela, ele acompanha a janela do topo: outra janela abriu por cima, ou a que o
  // hospedava fechou ou saiu da página (levaria o aviso junto).
  const temAviso = itens.length > 0
  useEffect(() => {
    if (!temAviso) return
    return aoMudarJanela(() => setAlvo(janelaDoTopo()))
  }, [temAviso])

  const remover = useCallback((id: number) => {
    setItens((atual) => atual.filter((item) => item.id !== id))
  }, [])

  const mostrarToast = useCallback(
    (mensagem: string, opcoes?: MostrarToastOpcoes) => {
      const id = proximoId.current++
      const tom = opcoes?.tom ?? 'sucesso'
      const duracaoMs = opcoes?.duracaoMs ?? (opcoes?.acao ? DURACAO_COM_ACAO_MS : DURACAO_PADRAO_MS)
      setAlvo(janelaDoTopo())
      setItens((atual) => [...atual, { id, mensagem, tom, acao: opcoes?.acao }])
      window.setTimeout(() => remover(id), duracaoMs)
    },
    [remover],
  )

  const value = useMemo<ToastState>(() => ({ mostrarToast }), [mostrarToast])

  return (
    <ToastContext value={value}>
      {children}
      {createPortal(
        <div
          ref={caixa}
          popover="manual"
          aria-live="polite"
          role="status"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] top-auto z-50 m-0 flex h-auto w-auto flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 md:bottom-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {itens.map((item) => (
            <div
              key={item.id}
              className={cn(
                'pointer-events-auto max-w-sm rounded-input border px-4 py-2.5 text-sm shadow-lg',
                TONS[item.tom],
              )}
            >
              <span>{item.mensagem}</span>
              {item.acao && (
                <button
                  type="button"
                  className="ml-3 font-semibold underline underline-offset-2 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                  onClick={() => {
                    item.acao?.aoClicar()
                    remover(item.id)
                  }}
                >
                  {item.acao.rotulo}
                </button>
              )}
            </div>
          ))}
        </div>,
        alvo?.isConnected ? alvo : document.body,
      )}
    </ToastContext>
  )
}
