// "Enviar pelo WhatsApp": abre o WhatsApp com o texto do convite e o link já escritos. Sem número:
// o dono escolhe o contato lá. Não há envio de e-mail no produto, então este é o caminho curto.
import { MessageCircle } from 'lucide-react'
import { LinkBotao, cn } from '@/shared/ui'
import { linkWhatsConvite } from './link_whats'

export function EnviarConviteWhats({ link, className }: { link: string; className?: string }) {
  return (
    <LinkBotao href={linkWhatsConvite(link)} target="_blank" variante="secondary" className={cn('text-salvia', className)}>
      <MessageCircle strokeWidth={1.75} className="size-4" aria-hidden />
      Enviar pelo WhatsApp
    </LinkBotao>
  )
}
