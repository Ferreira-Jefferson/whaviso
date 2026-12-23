import type { ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../api_client'
import { Button } from './Button'
import { cn } from './cn'

interface ErrorStateProps {
  titulo?: string
  descricao?: string
  /** Mostra o botao de nova tentativa quando informado. */
  aoTentarDeNovo?: () => void
  acao?: ReactNode
  className?: string
  /** Dentro de um cartão estreito: sem ícone, com menos margem e letra menor. */
  compacto?: boolean
}

/**
 * True quando todo erro de consulta ativo na tela e um 403: o servidor respondeu, o cargo e que nao abre a area.
 * Vale para toda tela, sem cada uma repassar o erro. Sem provider do React Query, devolve false.
 */
function useSoErroDePermissao(): boolean {
  let qc: ReturnType<typeof useQueryClient>
  try {
    // Sem provider o hook lança antes de qualquer outro hook, então a ordem dos hooks não muda.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    qc = useQueryClient()
  } catch {
    return false
  }
  const comErro = qc.getQueryCache().findAll({ predicate: (q) => q.state.status === 'error' && q.getObserversCount() > 0 })
  return comErro.length > 0 && comErro.every((q) => q.state.error instanceof ApiError && q.state.error.isForbidden)
}

/**
 * @peca ErrorState
 * @use Falha ao carregar uma área. Trata o 403 sozinho.
 * @nao Console da plataforma: AreaErroConsole. Erro de ação: Banner.
 * @exemplo <ErrorState aoTentarDeNovo={() => void consulta.refetch()} />
 */
/** Estado de erro de uma area (nao da pagina toda). Anunciado a leitores de tela via role=alert. */
export function ErrorState({
  titulo: tituloProp,
  descricao: descricaoProp,
  aoTentarDeNovo: aoTentarDeNovoProp,
  acao,
  className,
  compacto = false,
}: ErrorStateProps) {
  const semPermissao = useSoErroDePermissao()
  const titulo = tituloProp ?? (semPermissao ? 'Sem permissão' : 'Não foi possível carregar')
  const descricao =
    descricaoProp ??
    (semPermissao
      ? 'Seu cargo não dá acesso a esta área. Se você precisa dela, peça ao dono da loja.'
      : 'O servidor não respondeu. Seus dados estão a salvo. Tente de novo em instantes.')
  // Tentar de novo não resolve falta de permissão.
  const aoTentarDeNovo = semPermissao && descricaoProp === undefined ? undefined : aoTentarDeNovoProp
  return (
    <div
      role="alert"
      className={cn('flex items-start rounded-card border border-barro/30 bg-barro/10', compacto ? 'p-3' : 'gap-4 p-6', className)}
    >
      {!compacto && <AlertCircle className="mt-0.5 size-7 flex-none text-barro-texto" strokeWidth={1.75} aria-hidden />}
      <div className="min-w-0">
        <h3 className={cn('text-barro-texto', compacto ? 'text-base' : 'text-lg')}>{titulo}</h3>
        <p className="mt-1 text-sm text-tinta">{descricao}</p>
        {(aoTentarDeNovo || acao) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {aoTentarDeNovo && (
              <Button variante="secondary" onClick={aoTentarDeNovo}>
                Tentar de novo
              </Button>
            )}
            {acao}
          </div>
        )}
      </div>
    </div>
  )
}
