// CopyLinkButton: copia um link para a área de transferência com micro-feedback
// "copiado!". Mostra o link em campo somente-leitura ao lado do botão.
import { useCallback, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from './Button'
import { cn } from './cn'

interface CopyLinkButtonProps {
  /** O link a ser copiado e exibido. */
  link: string
  /** Nome do campo para leitor de tela. Padrão: convite. */
  rotulo?: string
  className?: string
}

/**
 * @peca CopyLinkButton
 * @use Mostrar um link e copiar.
 * @nao Link de navegação: Link do react-router.
 * @exemplo <CopyLinkButton link={url} rotulo="Link da loja" />
 */
export function CopyLinkButton({ link, rotulo = 'Link de aceite', className }: CopyLinkButtonProps) {
  const [copiado, setCopiado] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const copiar = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      // Fallback: seleciona o campo para cópia manual (raro).
      return
    }
    setCopiado(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopiado(false), 1800)
  }, [link])

  return (
    <div className={cn('flex items-stretch gap-2', className)}>
      <input
        type="text"
        readOnly
        value={link}
        onFocus={(e) => e.currentTarget.select()}
        aria-label={rotulo}
        className="min-w-0 flex-1 rounded-input border border-linha-campo bg-papel-2 px-3 py-2.5 text-sm text-tinta-2"
      />
      <Button
        type="button"
        variante="secondary"
        onClick={copiar}
        className={cn('shrink-0 transition-colors', copiado && 'text-folha-texto')}
        aria-live="polite"
      >
        {copiado ? (
          <>
            <Check strokeWidth={1.75} className="size-4" />
            Copiado!
          </>
        ) : (
          <>
            <Copy strokeWidth={1.75} className="size-4" />
            Copiar
          </>
        )}
      </Button>
    </div>
  )
}
