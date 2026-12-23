// Seletor de loja do topo do shell (ver docs/pivot/mocks/shell/shell.html).
import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { cn } from '../ui/cn'
import { calcularBranding } from './branding'
import { iniciais } from './iniciais'
import type { LojaResumo } from './contratos'
import { useTenant } from './context'
import { useOutraAbaEmOutraLoja } from './outra_aba'

export function AvatarLoja({ loja, className }: { loja: LojaResumo; className?: string }) {
  const marca = calcularBranding(loja.cores)
  // logo_url so e usado em <img> se for https (defesa em profundidade; a api ja valida por allowlist).
  const logo = loja.logo_url && /^https:\/\//i.test(loja.logo_url) ? loja.logo_url : null
  return logo ? (
    <img src={logo} alt="" className={cn('size-8 flex-none rounded-full bg-papel-2 object-cover', className)} />
  ) : (
    <span
      aria-hidden
      style={marca ? { background: marca.primaria, color: marca.sobrePrimaria } : undefined}
      className={cn(
        'flex size-8 flex-none items-center justify-center rounded-full bg-salvia text-sm font-bold text-sobre-marca',
        className,
      )}
    >
      {iniciais(loja.nome)}
    </span>
  )
}

export function SeletorLoja() {
  const { lojas, lojaAtiva, selecionarLoja } = useTenant()
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const outraAba = useOutraAbaEmOutraLoja(lojaAtiva?.id ?? null, lojaAtiva?.nome ?? null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [aberto])

  if (!lojaAtiva) return null

  function aoTeclar(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setAberto(false)
      raiz.current?.querySelector<HTMLButtonElement>('button[aria-haspopup]')?.focus()
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const itens = [...(raiz.current?.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]') ?? [])]
      const i = itens.indexOf(document.activeElement as HTMLButtonElement)
      const prox = e.key === 'ArrowDown' ? (i + 1) % itens.length : (i - 1 + itens.length) % itens.length
      itens[prox]?.focus()
      e.preventDefault()
    }
  }

  return (
    <div ref={raiz} className="relative min-w-0" onKeyDown={aoTeclar}>
      <Button
        type="button"
        variante="secondary"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={menuId}
        onClick={() => setAberto((v) => !v)}
        className="w-full max-w-[340px] justify-start gap-2.5 py-1.5 pl-1.5 pr-3 text-left text-base font-normal"
      >
        <AvatarLoja loja={lojaAtiva} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold leading-tight">{lojaAtiva.nome}</span>
          <span className="block text-xs leading-tight text-tinta-2">
            {lojas.length > 1 ? 'Trocar de loja' : 'Loja ativa'}
          </span>
        </span>
        {lojas.length > 1 && <ChevronDown className="size-5 flex-none text-tinta-2" strokeWidth={1.75} aria-hidden />}
      </Button>

      {outraAba && (
        <p
          role="status"
          className="absolute left-0 top-[calc(100%+4px)] z-10 w-[min(340px,calc(100vw-32px))] rounded-input border border-linha bg-cartao px-3 py-1.5 text-xs text-tinta-2 shadow-cartao"
        >
          Outra aba mostra "{outraAba}". Cada aba tem a sua loja ativa.
        </p>
      )}

      {aberto && lojas.length > 1 && (
        <Card
          id={menuId}
          role="menu"
          aria-label="Lojas"
          className="absolute left-0 top-[calc(100%+6px)] z-30 w-[min(340px,calc(100vw-32px))] p-2 shadow-flutuante"
        >
          {lojas.map((l) => {
            const ativa = l.id === lojaAtiva.id
            return (
              <Button
                key={l.id}
                type="button"
                variante="ghost"
                role="menuitemradio"
                aria-checked={ativa}
                onClick={() => {
                  selecionarLoja(l.id)
                  setAberto(false)
                }}
                className={cn(
                  'min-h-12 w-full justify-start gap-3 rounded-input p-2.5 text-left text-base font-normal text-tinta hover:bg-papel-2',
                  ativa && 'bg-papel-2',
                )}
              >
                <AvatarLoja loja={l} />
                <span className="min-w-0 flex-1 truncate font-bold">{l.nome}</span>
                {ativa && <Check className="size-5 text-salvia" strokeWidth={1.75} aria-hidden />}
              </Button>
            )
          })}
        </Card>
      )}
    </div>
  )
}
