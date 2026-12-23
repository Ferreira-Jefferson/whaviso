import type { ReactNode } from 'react'
import { cn } from './cn'

type Tom = 'neutro' | 'marca' | 'sucesso' | 'atencao' | 'erro' | 'revisao'

const TONS: Record<Tom, string> = {
  neutro: 'bg-papel-2 text-tinta-2',
  marca: 'bg-salvia-claro text-salvia',
  sucesso: 'bg-folha-claro text-folha-texto',
  atencao: 'bg-ambar-claro text-ambar-texto',
  erro: 'bg-barro/10 text-barro-texto',
  revisao: 'bg-revisao-claro text-revisao',
}

/**
 * @peca Badge
 * @use Selo curto de status ou contagem, sempre com texto.
 * @nao Cliente suspeito: SeloSuspeito. Ação: Button.
 * @exemplo <Badge tom="sucesso">Pago</Badge>
 */
/** Selo curto de status/contagem. O significado nunca depende so da cor: sempre leva texto. */
export function Badge({ tom = 'neutro', children, className }: { tom?: Tom; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-pill px-2.5 py-0.5 text-xs font-bold leading-5',
        TONS[tom],
        className,
      )}
    >
      {children}
    </span>
  )
}
