// Base única de tudo que abre POR CIMA da tela preso a um elemento (calendário, dica).
//
// Por que existe: o <dialog> modal fica na camada superior do navegador. Ele cobre e deixa inerte
// (sem clique nem foco) tudo o que está fora dele, com qualquer z-index. Um flutuante levado ao body
// por portal some atrás da janela; um `absolute` dentro dela é cortado pela rolagem.
// Solução: o elemento fica no lugar dele no DOM (dentro da janela, se houver, e na ordem certa do Tab)
// e entra na camada superior pelo atributo popover, por cima da janela e sem corte.
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type HTMLAttributes,
  type RefObject,
} from 'react'
import { cn } from './cn'

const MARGEM = 8

export type MotivoFechar = 'esc' | 'fora'

interface CamadaFlutuanteProps extends HTMLAttributes<HTMLElement> {
  /** Elemento a que a camada fica presa. */
  ancora: RefObject<HTMLElement | null>
  /** Botão que abre e fecha: o clique nele não conta como clique fora. */
  gatilho?: RefObject<HTMLElement | null>
  /** Lado preferido. Sem espaço, abre do outro lado. */
  lado?: 'abaixo' | 'acima'
  alinhar?: 'inicio' | 'centro'
  /** Com esta prop, Esc e clique fora pedem para fechar. O Esc fecha só a camada, não a janela em volta. */
  aoFechar?: (motivo: MotivoFechar) => void
  /** `span` quando a camada fica no meio de um texto. */
  como?: 'div' | 'span'
}

/** Limite de cima para quem prefere abrir acima: o título da janela não deve ser coberto. */
function fimDoTitulo(ancora: HTMLElement): number {
  const idTitulo = ancora.closest('dialog')?.getAttribute('aria-labelledby')
  const titulo = idTitulo ? document.getElementById(idTitulo) : null
  return Math.max(0, titulo?.getBoundingClientRect().bottom ?? 0)
}

function posicionar(el: HTMLElement, ancora: HTMLElement, lado: 'abaixo' | 'acima', alinhar: 'inicio' | 'centro') {
  const a = ancora.getBoundingClientRect()
  const largura = el.offsetWidth
  const altura = el.offsetHeight
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight

  const cabeAbaixo = a.bottom + MARGEM + altura <= vh - MARGEM
  const cabeAcima = a.top - MARGEM - altura >= (lado === 'acima' ? fimDoTitulo(ancora) : MARGEM)
  const acima = lado === 'acima' ? cabeAcima || !cabeAbaixo : !cabeAbaixo && cabeAcima

  const topo = acima ? a.top - MARGEM - altura : a.bottom + MARGEM
  const esquerda = alinhar === 'centro' ? a.left + a.width / 2 - largura / 2 : a.left
  el.style.top = `${Math.max(MARGEM, Math.min(topo, vh - altura - MARGEM))}px`
  el.style.left = `${Math.max(MARGEM, Math.min(esquerda, vw - largura - MARGEM))}px`
}

/**
 * @peca CamadaFlutuante
 * @use Base de peça que abre por cima da tela presa a um elemento (calendário, dica, lista). Funciona dentro de Dialog. Monte só enquanto está aberta.
 * @nao Data: DateInput. Dica: InfoHint. Janela: Dialog. Aviso: useToast.
 * @exemplo {aberto && <CamadaFlutuante ancora={botaoRef} aoFechar={() => setAberto(false)}>conteúdo</CamadaFlutuante>}
 */
export const CamadaFlutuante = forwardRef<HTMLElement, CamadaFlutuanteProps>(
  ({ ancora, gatilho = ancora, lado = 'abaixo', alinhar = 'inicio', aoFechar, como = 'div', className, children, ...rest }, ref) => {
    const el = useRef<HTMLElement>(null)
    useImperativeHandle(ref, () => el.current!)

    const fecharAtual = useRef(aoFechar)
    useEffect(() => {
      fecharAtual.current = aoFechar
    })

    // Entra na camada superior. Navegador sem popover (e o jsdom) fica com o `fixed` comum.
    useLayoutEffect(() => {
      el.current?.showPopover?.()
    }, [])

    // A cada render: o conteúdo pode ter mudado de tamanho.
    useLayoutEffect(() => {
      if (el.current && ancora.current) posicionar(el.current, ancora.current, lado, alinhar)
    })

    useEffect(() => {
      const reposicionar = () => {
        if (el.current && ancora.current) posicionar(el.current, ancora.current, lado, alinhar)
      }
      window.addEventListener('scroll', reposicionar, true)
      window.addEventListener('resize', reposicionar)
      return () => {
        window.removeEventListener('scroll', reposicionar, true)
        window.removeEventListener('resize', reposicionar)
      }
    }, [ancora, lado, alinhar])

    useEffect(() => {
      const clicou = (e: MouseEvent) => {
        const alvo = e.target as Node
        if (el.current?.contains(alvo) || gatilho.current?.contains(alvo)) return
        fecharAtual.current?.('fora')
      }
      // Na captura e com preventDefault: o Esc não chega ao <dialog>, que fecharia junto.
      const teclou = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || !fecharAtual.current) return
        e.preventDefault()
        e.stopPropagation()
        fecharAtual.current('esc')
      }
      // A janela em volta fechou e continua montada: a camada não pode reaparecer com ela.
      const janela = el.current?.closest('dialog')
      const janelaFechou = () => fecharAtual.current?.('fora')
      document.addEventListener('mousedown', clicou)
      document.addEventListener('keydown', teclou, true)
      janela?.addEventListener('close', janelaFechou)
      return () => {
        document.removeEventListener('mousedown', clicou)
        document.removeEventListener('keydown', teclou, true)
        janela?.removeEventListener('close', janelaFechou)
      }
    }, [gatilho])

    const Tag = como as 'div'
    return (
      <Tag
        ref={el as RefObject<HTMLDivElement>}
        popover="manual"
        className={cn(
          'fixed inset-auto z-50 m-0 max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-auto',
          'whitespace-normal text-left font-normal normal-case tracking-normal',
          className,
        )}
        {...rest}
      >
        {children}
      </Tag>
    )
  },
)
CamadaFlutuante.displayName = 'CamadaFlutuante'
