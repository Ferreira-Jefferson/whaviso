// Menu do console no celular: uma fileira rolável. Quando há itens fora da tela, a borda esmaece e
// ganha uma seta; o item da tela atual entra sempre à vista.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { BotaoIcone, cn } from '@/shared/ui'

/** Largura do esmaecido e da seta: o item à vista nunca para embaixo deles. */
const FAIXA = 44

const SETA = 'absolute inset-y-0 h-auto rounded-none text-salvia hover:bg-transparent hover:text-salvia'

export function MenuConsoleMovel({ children }: { children: ReactNode }) {
  const trilho = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const [mais, setMais] = useState({ antes: false, depois: false })

  const medir = useCallback(() => {
    const el = trilho.current
    if (!el) return
    const antes = el.scrollLeft > 1
    const depois = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setMais((m) => (m.antes === antes && m.depois === depois ? m : { antes, depois }))
  }, [])

  // Os itens chegam com as permissões: mede a cada render e quando a largura muda.
  useEffect(medir)
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !trilho.current) return
    const observador = new ResizeObserver(medir)
    observador.observe(trilho.current)
    return () => observador.disconnect()
  }, [medir])

  // Rola só o trilho (scrollIntoView rolaria a página junto).
  const quantidade = useRef(0)
  useEffect(() => {
    quantidade.current = 0
  }, [pathname])
  useEffect(() => {
    const el = trilho.current
    const ativo = el?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!el || !ativo || quantidade.current === el.childElementCount) return
    quantidade.current = el.childElementCount
    const trecho = el.getBoundingClientRect()
    const item = ativo.getBoundingClientRect()
    if (item.left < trecho.left + FAIXA) el.scrollLeft -= trecho.left + FAIXA - item.left
    else if (item.right > trecho.right - FAIXA) el.scrollLeft += item.right - trecho.right + FAIXA
    medir()
  })

  const andar = (sentido: 1 | -1) => {
    const el = trilho.current
    if (el) el.scrollBy?.({ left: sentido * (el.clientWidth - 2 * FAIXA), behavior: 'smooth' })
  }
  const mascara = `linear-gradient(to right, ${mais.antes ? `transparent, black ${FAIXA * 1.5}px` : 'black'}, ${mais.depois ? `black calc(100% - ${FAIXA * 1.5}px), transparent` : 'black'})`

  return (
    <div className="sticky top-[60px] z-10 border-b border-linha bg-papel/95 backdrop-blur md:hidden">
      <nav
        ref={trilho}
        aria-label="Console do operador"
        onScroll={medir}
        style={{ maskImage: mascara, scrollPaddingInline: FAIXA }}
        className="flex gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </nav>
      {/* Atalho de toque e mouse; pelo teclado, o Tab já traz cada item à vista. */}
      {mais.antes && (
        <BotaoIcone rotulo="Ver itens anteriores" tabIndex={-1} aria-hidden="true" data-testid="menu-antes" onClick={() => andar(-1)} className={cn(SETA, 'left-0')}>
          <ChevronLeft className="size-5" strokeWidth={2} />
        </BotaoIcone>
      )}
      {mais.depois && (
        <BotaoIcone rotulo="Ver próximos itens" tabIndex={-1} aria-hidden="true" data-testid="menu-depois" onClick={() => andar(1)} className={cn(SETA, 'right-0')}>
          <ChevronRight className="size-5" strokeWidth={2} />
        </BotaoIcone>
      )}
    </div>
  )
}
