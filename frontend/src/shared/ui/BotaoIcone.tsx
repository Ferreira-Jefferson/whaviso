import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { cn } from './cn'
import { Spinner } from './Spinner'

type Variante = 'neutro' | 'borda' | 'cheio' | 'perigo' | 'perigoBorda'

const VARIANTES: Record<Variante, string> = {
  neutro: 'text-tinta-2 hover:bg-papel-2 hover:text-tinta',
  borda: 'border border-linha bg-cartao text-tinta hover:bg-papel-2',
  cheio: 'bg-salvia text-papel hover:bg-tinta disabled:bg-salvia/50 aria-disabled:bg-salvia/50',
  perigo: 'text-barro-texto hover:bg-barro/10',
  perigoBorda: 'border border-barro bg-barro-claro text-barro-texto hover:bg-barro/20',
}

interface BotaoIconeProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> {
  /** Nome do botão para o leitor de tela e dica ao passar o mouse. Ex.: "Voltar para a lista". */
  rotulo: string
  /** O ícone, com aria-hidden. */
  children: ReactNode
  variante?: Variante
  carregando?: boolean
  /** Botão baixo e de canto reto, para cartão com muitos botões. No toque continua com 44px. */
  fino?: boolean
  ref?: Ref<HTMLButtonElement>
}

/**
 * @peca BotaoIcone
 * @use Ação em que só aparece o ícone: voltar, fechar, editar, remover, enviar, mais e menos.
 * @nao Se há texto visível, use Button. Para ligar e desligar, use Switch ou ChipAlternar.
 * @exemplo <BotaoIcone rotulo="Voltar para a lista" onClick={voltar}><ArrowLeft className="size-5" aria-hidden /></BotaoIcone>
 */
export function BotaoIcone({
  rotulo,
  children,
  variante = 'neutro',
  carregando = false,
  fino = false,
  disabled,
  className,
  type = 'button',
  title,
  onClick,
  ...rest
}: BotaoIconeProps) {
  return (
    <button
      type={type}
      aria-label={rotulo}
      title={title ?? rotulo}
      aria-busy={carregando || undefined}
      // Na espera, aria-disabled: o foco do teclado fica no botão (ver Button).
      disabled={disabled && !carregando}
      aria-disabled={carregando || undefined}
      className={cn(
        'inline-flex size-11 flex-none items-center justify-center rounded-pill transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
        'disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60',
        VARIANTES[variante],
        fino && 'size-9 rounded-input pointer-coarse:size-11',
        className,
      )}
      {...rest}
      onClick={(e) => {
        if (carregando) {
          e.preventDefault()
          e.stopPropagation()
          return
        }
        onClick?.(e)
      }}
    >
      {carregando ? <Spinner /> : children}
    </button>
  )
}
