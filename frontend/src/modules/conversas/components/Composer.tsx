import { CampoMensagem } from '@/shared/ui'

const TEXTO_MAX = 4096

interface Props {
  aoEnviar: (texto: string) => void
  enviando: boolean
  /** Quando preenchido, o campo some e mostramos o motivo (ex.: janela fechada, com a automacao). */
  bloqueio: string | null
  /** Aviso discreto acima do campo (ex.: o 1o envio assume a conversa). */
  dica?: string | null
}

/** Caixa de resposta do atendente. So aparece quando o contrato permite responder (conversa em 'humano'). */
export function Composer({ aoEnviar, enviando, bloqueio, dica }: Props) {
  return (
    <CampoMensagem
      rotulo="Mensagem para o cliente"
      maximo={TEXTO_MAX}
      aoEnviar={aoEnviar}
      enviando={enviando}
      dica={dica}
      bloqueio={bloqueio}
    />
  )
}
