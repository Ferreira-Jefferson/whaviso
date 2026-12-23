import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Info, Send } from 'lucide-react'
import { BotaoIcone } from './BotaoIcone'
import { Spinner } from './Spinner'
import { cn } from './cn'

interface CampoMensagemProps {
  /** Nome do campo para o leitor de tela. Ex.: "Mensagem para o cliente". */
  rotulo: string
  placeholder?: string
  /** Limite de caracteres. */
  maximo: number
  aoEnviar: (texto: string) => void
  enviando: boolean
  rotuloEnviar?: string
  /** Aviso discreto acima do campo. */
  dica?: string | null
  /** Motivo para não responder agora: o aviso toma o lugar do campo e o rascunho fica guardado. */
  bloqueio?: string | null
  className?: string
}

/**
 * @peca CampoMensagem
 * @use Caixa de resposta no rodapé de uma conversa: Enter envia, Shift+Enter quebra a linha.
 * @nao Para texto longo de formulário, use Field com Textarea.
 * @exemplo <CampoMensagem rotulo="Resposta ao chamado" maximo={2000} enviando={false} bloqueio={motivo} aoEnviar={enviar} />
 */
export function CampoMensagem({
  rotulo,
  placeholder = 'Escreva uma mensagem',
  maximo,
  aoEnviar,
  enviando,
  rotuloEnviar = 'Enviar mensagem',
  dica,
  bloqueio,
  className,
}: CampoMensagemProps) {
  const [texto, setTexto] = useState('')
  const limpo = texto.trim()
  const podeEnviar = limpo.length > 0 && limpo.length <= maximo && !enviando

  function aoSubmeter(e: FormEvent) {
    e.preventDefault()
    if (!podeEnviar) return
    aoEnviar(limpo)
    setTexto('')
  }

  function aoTeclar(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey) return
    e.preventDefault()
    // Enter que só confirma a escrita assistida (IME) não envia. O 229 cobre o Safari.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    e.currentTarget.form?.requestSubmit()
  }

  // Desmontar a peça apagaria o rascunho: o bloqueio troca só o que ela desenha.
  if (bloqueio) {
    return (
      <div className={cn('flex-none border-t border-linha bg-papel-2 px-4 py-3', className)}>
        <p className="flex items-start gap-2 text-miudo text-tinta-2">
          <Info className="mt-0.5 size-4 flex-none" aria-hidden />
          <span>{bloqueio}</span>
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={aoSubmeter} className={cn('flex-none border-t border-linha bg-cartao px-3 py-2.5', className)}>
      {dica && <p className="mb-1.5 text-xs text-tinta-2">{dica}</p>}
      <div className="flex items-end gap-2">
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, maximo))}
          onKeyDown={aoTeclar}
          rows={1}
          placeholder={placeholder}
          aria-label={rotulo}
          className="max-h-32 min-h-11 w-full min-w-0 flex-1 resize-none rounded-input border border-linha-campo bg-cartao px-3 py-2.5 text-sm text-tinta [field-sizing:content] placeholder:text-tinta-2/90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-salvia"
        />
        <BotaoIcone type="submit" variante="cheio" rotulo={rotuloEnviar} disabled={!podeEnviar}>
          {enviando ? <Spinner className="text-papel" /> : <Send className="size-5" aria-hidden />}
        </BotaoIcone>
      </div>
    </form>
  )
}
