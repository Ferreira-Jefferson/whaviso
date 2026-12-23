import { cn } from './cn'

/**
 * @peca Skeleton
 * @use Carregando, no formato do conteúdo que vai aparecer.
 * @nao Ação em andamento: prop loading do Button.
 * @exemplo <Skeleton className="h-24 w-full" />
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-input bg-papel-2', className)}
    />
  )
}
