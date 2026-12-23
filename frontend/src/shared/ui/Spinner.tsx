import { cn } from './cn'

/**
 * @peca Spinner
 * @use Espera curta sem formato conhecido.
 * @nao Área de conteúdo: Skeleton. Botão: prop loading.
 * @exemplo <Spinner />
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Carregando"
      className={cn(
        'inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent',
        className,
      )}
    />
  )
}
