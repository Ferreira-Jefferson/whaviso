// Classes do botão, divididas entre o Button (ação) e o LinkBotao (navegação).
import { cn } from './cn'

export type VarianteBotao = 'primary' | 'secondary' | 'ghost' | 'destructive'

export type TamanhoBotao = 'md' | 'sm' | 'icone'

const TAMANHOS: Record<TamanhoBotao, string> = {
  md: 'px-5 py-2.5',
  // Barra de ações densa: pílula baixa no computador, 44px no toque.
  sm: 'min-h-10 px-3 py-1.5 text-miudo font-bold pointer-coarse:min-h-11',
  icone: 'w-11 px-0',
}

const VARIANTES: Record<VarianteBotao, string> = {
  primary: 'bg-salvia text-papel hover:bg-tinta disabled:bg-salvia/60 aria-disabled:bg-salvia/60',
  secondary: 'bg-cartao text-tinta border border-linha hover:bg-papel-2',
  ghost: 'bg-transparent text-salvia hover:bg-salvia-claro',
  destructive: 'bg-barro text-papel hover:opacity-90',
}

export function classesBotao(variante: VarianteBotao = 'primary', tamanho: TamanhoBotao = 'md', className?: string): string {
  return cn(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-pill pointer-coarse:min-w-11',
    'text-sm font-medium transition-[background-color,opacity] duration-150',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
    'disabled:cursor-not-allowed aria-disabled:cursor-not-allowed',
    TAMANHOS[tamanho],
    VARIANTES[variante],
    className,
  )
}
