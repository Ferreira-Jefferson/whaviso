import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { classesBotao, type TamanhoBotao, type VarianteBotao } from './botao_estilo'
import { Spinner } from './Spinner'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao
  /** `sm`: barra de ações densa. `icone`: quadrado só com ícone (prefira BotaoIcone). */
  tamanho?: TamanhoBotao
  loading?: boolean
  children: ReactNode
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
  ...rest
}: ButtonProps) {
  return (
    <button
      className={classesBotao(variante, tamanho, className)}
      disabled={disabled || loading}
      aria-busy={loading}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  )
}
