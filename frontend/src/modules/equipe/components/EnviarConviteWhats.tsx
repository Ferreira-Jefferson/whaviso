// "Enviar pelo WhatsApp": abre o WhatsApp com o texto do convite e o link já escritos. Sem número:
// o dono escolhe o contato lá. Não há envio de e-mail no produto, então este é o caminho curto.
import { MessageCircle } from 'lucide-react'
import { cn } from '@/shared/ui'
import { linkWhatsConvite } from './link_whats'

export function EnviarConviteWhats({ link, className }: { link: string; className?: string }) {
  return (
    <a
      href={linkWhatsConvite(link)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-input border border-linha bg-cartao px-4 text-sm font-bold text-salvia focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
        className,
      )}
    >
      <MessageCircle strokeWidth={1.75} className="size-4" aria-hidden />
      Enviar pelo WhatsApp
    </a>
  )
}
