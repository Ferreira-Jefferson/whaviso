import type { ReactNode } from 'react'
import { cn } from './cn'

type Tom = 'info' | 'sucesso' | 'atencao' | 'erro'

interface BannerProps {
  tom?: Tom
  children: ReactNode
  className?: string
}

const TONS: Record<Tom, string> = {
  info: 'bg-salvia-claro text-salvia border-salvia/20',
  sucesso: 'bg-folha-claro text-folha-texto border-folha/20',
  atencao: 'bg-ambar-claro text-ambar-texto border-ambar/20',
  erro: 'bg-barro/10 text-barro-texto border-barro/20',
}

/**
 * @peca Banner
 * @use Aviso curto que fica na tela: erro de ação, atenção ou sucesso.
 * @nao Aviso que some sozinho: useToast. Falha ao carregar: ErrorState.
 * @exemplo <Banner tom="erro">Não foi possível salvar.</Banner>
 */
// Aviso curto no topo de um formulário/página (sucesso, erro amigável, info).
export function Banner({ tom = 'info', children, className }: BannerProps) {
  return (
    <div
      role={tom === 'erro' ? 'alert' : 'status'}
      className={cn(
        'rounded-input border px-3 py-2.5 text-sm',
        TONS[tom],
        className,
      )}
    >
      {children}
    </div>
  )
}
