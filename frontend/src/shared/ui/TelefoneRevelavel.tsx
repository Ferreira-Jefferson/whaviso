// Telefone protegido: a tela mostra só o final (mascarado). Dono e gerente tocam em "Mostrar" para
// ver o número inteiro e ligar. O número em claro vem de uma chamada própria (a api audita quem viu)
// e fica só neste componente: nunca entra em cache, em log nem na lista.
import { useState } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { cn } from './cn'

interface TelefoneRevelavelProps {
  /** Telefone mascarado que a api devolve na ficha. Sem ele, mostra "não informado". */
  mascarado: string | null
  /** Busca o número em claro (POST .../telefone/revelar). */
  aoRevelar: () => Promise<string>
  /** Falso quando o cargo não tem `dados_sensiveis:revelar`: some o botão e fica só o final. Padrão: verdadeiro. */
  podeRevelar?: boolean
  className?: string
  /** Texto do erro 403. Padrão: o das lojas (dono e gerente). */
  mensagemSemPermissao?: string
}

/** 429: diz que o limite de números por minuto foi atingido e quando tentar de novo (marcos-r12-003). */
function mensagemDeErro(e: unknown, mensagemSemPermissao?: string): string {
  if (e instanceof ApiError && e.status === 403) {
    return mensagemSemPermissao ?? 'Só o dono e a gerente podem ver o número inteiro.'
  }
  if (e instanceof ApiError && e.isRateLimited) {
    const s = e.retryAfterSegundos
    const quando = s && s > 0 ? `em ${s} ${s === 1 ? 'segundo' : 'segundos'}` : 'em cerca de 1 minuto'
    return `Você atingiu o limite de números mostrados por minuto. Tente de novo ${quando}.`
  }
  return 'Não foi possível mostrar o número. Tente de novo.'
}

/**
 * @peca TelefoneRevelavel
 * @use Telefone mascarado com o botão Mostrar, auditado pela api.
 * @nao Digitar telefone: PhoneInput.
 * @exemplo <TelefoneRevelavel mascarado="•••• 1234" aoRevelar={revelar} />
 */
export function TelefoneRevelavel({ mascarado, aoRevelar, podeRevelar = true, className, mensagemSemPermissao }: TelefoneRevelavelProps) {
  const [claro, setClaro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  if (!mascarado) return <span className={className}>Telefone não informado</span>
  if (!podeRevelar) {
    return (
      <span className={cn('inline-flex flex-wrap items-center gap-2', className)}>
        <Lock className="size-3.5 flex-none text-tinta-2" aria-hidden />
        <span className="tabular-nums text-tinta">{mascarado}</span>
      </span>
    )
  }

  async function mostrar() {
    setErro(null)
    setCarregando(true)
    try {
      setClaro(await aoRevelar())
    } catch (e) {
      setErro(mensagemDeErro(e, mensagemSemPermissao))
    } finally {
      setCarregando(false)
    }
  }

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-2', className)}>
      {claro ? null : <Lock className="size-3.5 flex-none text-tinta-2" aria-hidden />}
      <span className="tabular-nums text-tinta">{claro ?? mascarado}</span>
      {claro ? (
        <button
          type="button"
          onClick={() => setClaro(null)}
          className="inline-flex items-center gap-1 text-xs font-medium text-salvia underline underline-offset-2 hover:opacity-80"
        >
          <EyeOff className="size-3.5" aria-hidden />
          Ocultar
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void mostrar()}
          disabled={carregando}
          className="inline-flex items-center gap-1 text-xs font-medium text-salvia underline underline-offset-2 hover:opacity-80 disabled:opacity-50"
        >
          <Eye className="size-3.5" aria-hidden />
          Mostrar número
        </button>
      )}
      <span className="basis-full text-xs text-tinta-2">Este acesso fica registrado.</span>
      {erro && (
        <span role="alert" className="basis-full text-xs text-barro-texto">
          {erro}
        </span>
      )}
    </span>
  )
}
