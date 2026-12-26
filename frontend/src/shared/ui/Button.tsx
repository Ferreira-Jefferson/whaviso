import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { classesBotao, type TamanhoBotao, type VarianteBotao } from './botao_estilo'
import { Spinner } from './Spinner'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao
  /** `sm`: barra de ações densa. `fino`: muitos botões no mesmo cartão. `icone`: quadrado só com ícone (prefira BotaoIcone). */
  tamanho?: TamanhoBotao
  /**
   * Espera da ação. O botão usa `aria-disabled`, e não `disabled`, para o foco do teclado não cair
   * no <body>. Clique, Enter e envio do formulário ficam barrados.
   */
  loading?: boolean
  children: ReactNode
  ref?: Ref<HTMLButtonElement>
}

/**
 * @peca Button
 * @use Ação com texto visível: salvar, criar, confirmar, excluir.
 * @nao Só ícone é BotaoIcone. Navegar é LinkBotao. Texto sublinhado é LinkTexto.
 * @exemplo <Button variante="secondary" tamanho="sm" loading={salvando}>Salvar</Button>
 */
export function Button({
  variante = 'primary',
  tamanho = 'md',
  loading = false,
  disabled,
  className,
  children,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={classesBotao(variante, tamanho, className)}
      disabled={disabled && !loading}
      aria-disabled={loading || undefined}
      aria-busy={loading}
      {...rest}
      onClick={(e) => {
        // preventDefault barra o envio do formulário, inclusive o do Enter num campo.
        if (loading) {
          e.preventDefault()
          e.stopPropagation()
          return
        }
        onClick?.(e)
      }}
    >
      {loading && <Spinner />}
      {children}
    </button>
  )
}
