import type { ReactNode } from 'react'
import { cn } from './cn'

interface BolhaMensagemProps {
  /** `direita`: quem usa a tela. `esquerda`: a outra ponta. */
  lado: 'direita' | 'esquerda'
  /** Na direita, fundo claro: mensagem da automação, não de uma pessoa. */
  suave?: boolean
  /** Nome sobre o texto. */
  autor?: string
  hora: string
  /** Ícone depois da hora (ex.: enviado), com aria-hidden. */
  selo?: ReactNode
  /** Texto em itálico: aviso no lugar do conteúdo (ex.: áudio não suportado). */
  italico?: boolean
  children: ReactNode
}

/**
 * @peca BolhaMensagem
 * @use Uma mensagem dentro de uma conversa ou chamado.
 * @nao Aviso do sistema no meio da conversa não é bolha: é uma pílula centrada do próprio módulo.
 * @exemplo <BolhaMensagem lado="direita" autor="Você" hora="14:02">Já saiu.</BolhaMensagem>
 */
export function BolhaMensagem({ lado, suave = false, autor, hora, selo, italico = false, children }: BolhaMensagemProps) {
  const direita = lado === 'direita'
  const forte = direita && !suave
  return (
    <div className={cn('flex', direita ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'min-w-0 max-w-[82%] rounded-2xl px-3 py-2 text-sm shadow-sm sm:max-w-[72%]',
          !direita && 'rounded-tl-sm border border-linha bg-cartao text-tinta',
          direita && 'rounded-tr-sm',
          forte && 'bg-salvia text-papel',
          direita && suave && 'bg-salvia-claro text-tinta',
        )}
      >
        {autor && <p className={cn('mb-0.5 text-mini font-bold', forte ? 'text-papel/80' : 'text-salvia')}>{autor}</p>}
        <p className={cn('whitespace-pre-wrap break-words', italico && 'italic opacity-80')}>{children}</p>
        <span className={cn('mt-1 flex items-center justify-end gap-1 text-mini tabular-nums', forte ? 'text-papel/70' : 'text-tinta-2')}>
          {hora}
          {selo}
        </span>
      </div>
    </div>
  )
}
