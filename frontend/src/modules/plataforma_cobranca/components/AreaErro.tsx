// Erro de uma area. 403 = o cargo nao abre esta area ("Sem permissão", mesmo padrao das outras telas do console).
import { ApiError } from '@/shared/api_client'
import { ErrorState } from '@/shared/ui'

const DESCRICAO_SEM_PERMISSAO = 'O seu cargo no console não dá acesso a esta área. Peça a um administrador da plataforma.'

export function AreaErro({
  erro,
  aoTentarDeNovo,
}: {
  erro: unknown
  aoTentarDeNovo: () => void
}) {
  // 403: sem botão de tentar de novo. O texto fala da equipe da plataforma, não do dono da loja
  // (helena-r10-001, mesma correção de helena-r9-002).
  if (erro instanceof ApiError && erro.isForbidden) return <ErrorState titulo="Sem permissão" descricao={DESCRICAO_SEM_PERMISSAO} />
  return <ErrorState aoTentarDeNovo={aoTentarDeNovo} />
}
