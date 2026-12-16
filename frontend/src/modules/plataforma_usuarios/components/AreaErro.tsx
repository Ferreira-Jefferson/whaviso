// Erro de uma area do console. 403 = o cargo do operador nao abre esta area ("Sem permissao").
import { ApiError } from '@/shared/api_client'
import { ErrorState } from '@/shared/ui'

export function AreaErro({
  erro,
  aoTentarDeNovo,
}: {
  erro: unknown
  aoTentarDeNovo: () => void
}) {
  // 403: ErrorState mostra "Sem permissão" com o texto padrão e sem botão de tentar de novo.
  if (erro instanceof ApiError && erro.isForbidden) return <ErrorState />
  return <ErrorState aoTentarDeNovo={aoTentarDeNovo} />
}
