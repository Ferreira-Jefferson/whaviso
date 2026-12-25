// Painel preso ao canto da tela que continua usável com uma janela (Dialog) aberta.
//
// Um <dialog> modal deixa inerte tudo o que está fora dele. Por isso o painel muda de casa: vai para
// dentro da janela do topo e volta para o body quando ela fecha (mesma solução do Toast). O popover
// põe o painel na camada superior, sem corte pela rolagem da janela.
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
// eslint-disable-next-line no-restricted-imports
import { createPortal } from 'react-dom'
import { cn } from './cn'
import { aoMudarJanela, janelaDoTopo } from './janela_topo'

interface PainelFlutuanteProps {
  /** Nome do painel para o leitor de tela. */
  rotulo: string
  /** `cima` tira o painel da frente do que está embaixo. */
  lado?: 'baixo' | 'cima'
  children: ReactNode
  className?: string
  ref?: Ref<HTMLElement>
}

/**
 * @peca PainelFlutuante
 * @use Painel de apoio no canto da tela, que não bloqueia a tela e segue usável sobre um Dialog (ex.: o Guia).
 * @nao Pedir dado ou confirmar: Dialog. Aviso curto: useToast. Preso a um botão: CamadaFlutuante.
 * @exemplo {ligado && <PainelFlutuante rotulo="Guia">conteúdo</PainelFlutuante>}
 */
export function PainelFlutuante({ rotulo, lado = 'baixo', children, className, ref }: PainelFlutuanteProps) {
  const [casa, setCasa] = useState<HTMLElement | null>(() => janelaDoTopo())
  const el = useRef<HTMLElement>(null)
  // Sem lista de dependências: a troca de casa recria o elemento.
  useImperativeHandle(ref, () => el.current!)

  useEffect(() => aoMudarJanela(() => setCasa(janelaDoTopo())), [])

  // Reentra na camada superior a cada troca de casa, para ficar por cima da janela nova.
  useLayoutEffect(() => {
    if (el.current?.isConnected) el.current.showPopover?.()
  }, [casa])

  return createPortal(
    <section
      ref={el}
      popover="manual"
      aria-label={rotulo}
      className={cn(
        'fixed inset-auto right-[max(0.75rem,env(safe-area-inset-right))] z-50 m-0 w-88 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain',
        'max-h-[60dvh] rounded-card border border-linha bg-cartao p-4 text-left text-sm text-tinta shadow-janela',
        lado === 'baixo'
          ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-[max(1rem,env(safe-area-inset-bottom))]'
          : 'top-[calc(4.25rem+env(safe-area-inset-top))]',
        className,
      )}
    >
      {children}
    </section>,
    casa?.isConnected ? casa : document.body,
  )
}
