import type { ReactNode } from 'react'
import { CheckCheck } from 'lucide-react'
import type { MensagemSaida } from '@/shared/contracts/_generated/conversas'
import { BolhaMensagem } from '@/shared/ui'
import { formatarHora } from '@/shared/format'
import { tokenizarWhatsApp } from '@/shared/format/whatsapp'
import { conteudoExibido, ladoDaBolha, ROTULO_AUTOR } from '../estados'

/** Aplica negrito/italico dos marcadores do WhatsApp sem alterar o texto em si. */
function formatar(texto: string): ReactNode {
  return tokenizarWhatsApp(texto).map((seg, i) => {
    let no: ReactNode = seg.texto
    if (seg.negrito) no = <strong className="font-semibold">{no}</strong>
    if (seg.italico) no = <em>{no}</em>
    return <span key={i}>{no}</span>
  })
}

/** Uma bolha de mensagem. O autor define o lado e a cor; sistema fica centralizado e discreto. */
export function Mensagem({ mensagem, mostrarAutor = true }: { mensagem: MensagemSaida; mostrarAutor?: boolean }) {
  const { texto, placeholder } = conteudoExibido(mensagem)
  const lado = ladoDaBolha(mensagem.autor)
  const hora = formatarHora(mensagem.criado_em)

  if (lado === 'centro') {
    return (
      <div className="my-1 flex justify-center">
        <span className="max-w-[90%] rounded-pill bg-papel-2 px-3 py-1 text-center text-xs text-tinta-2">
          <span className="font-bold">Automação</span>
          {' · '}
          {texto} · {hora}
        </span>
      </div>
    )
  }

  const direita = lado === 'direita'

  return (
    <BolhaMensagem
      lado={lado}
      suave={mensagem.autor !== 'humano'}
      autor={direita && mostrarAutor ? ROTULO_AUTOR[mensagem.autor] : undefined}
      hora={hora}
      selo={direita ? <CheckCheck strokeWidth={2} className="size-3" aria-hidden /> : undefined}
      italico={placeholder}
    >
      {formatar(texto)}
    </BolhaMensagem>
  )
}
