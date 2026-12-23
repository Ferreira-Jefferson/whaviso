import { ShieldAlert } from 'lucide-react'
import { cn } from './cn'

/**
 * @peca SeloSuspeito
 * @use Marcar cliente suspeito em lista ou cartão.
 * @nao Explicar o motivo: AlertaClienteSuspeito.
 * @exemplo <SeloSuspeito />
 */
/** Selo curto para listas e cartões. Fica forte (vermelho, com ícone) para a equipe ver na correria. */
export function SeloSuspeito({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-pill bg-barro px-2 py-0.5 text-xs font-bold leading-5 text-white',
        className,
      )}
    >
      <ShieldAlert className="size-3.5" aria-hidden />
      Suspeito
    </span>
  )
}

/**
 * @peca AlertaClienteSuspeito
 * @use Alerta de cliente suspeito no pedido ou na conversa, com o motivo.
 * @nao Lista densa: SeloSuspeito.
 * @exemplo <AlertaClienteSuspeito motivo={motivo} />
 */
/** Alerta de cliente suspeito (pedido, conversa): diz o que conferir e mostra o motivo da loja. */
export function AlertaClienteSuspeito({
  motivo,
  compacto = false,
  className,
}: {
  motivo?: string | null
  /** Só o selo e o motivo, sem a orientação (cartão pequeno e lista). */
  compacto?: boolean
  className?: string
}) {
  const texto = motivo?.trim()
  return (
    <div
      role="alert"
      className={cn('rounded-input border-2 border-barro bg-barro/10 px-3 py-2 text-sm text-barro-texto', className)}
    >
      <p className="flex items-center gap-1.5 font-bold">
        <ShieldAlert className="size-4 flex-none" aria-hidden />
        {compacto ? 'Cliente suspeito' : 'Cliente suspeito: confira o comprovante e o endereço antes de aceitar'}
      </p>
      {texto && <p className="mt-0.5 break-words font-medium">Motivo: {texto}</p>}
    </div>
  )
}
