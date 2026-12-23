// Erro de uma área do console da plataforma. No 403 troca o texto e não oferece nova tentativa.
// Nas telas da loja use o ErrorState, que já trata a falta de permissão pelo cargo.
import { ApiError } from '../api_client'
import { ErrorState } from './ErrorState'

interface TextoSemPermissao {
  titulo?: string
  descricao: string
}

interface AreaErroConsoleProps {
  /** O erro da consulta (ex.: `lista.error`). */
  erro: unknown
  /** Ignorado no 403: tentar de novo não resolve falta de permissão. */
  aoTentarDeNovo?: () => void
  /** Texto próprio do 403, quando a área precisa dizer qual permissão falta. */
  semPermissao?: TextoSemPermissao
}

const TITULO_PADRAO = 'Acesso restrito à equipe Whaviso'
const DESCRICAO_PADRAO = 'Este console é só para operadores da plataforma. Sua conta não tem esse acesso.'

/**
 * @peca AreaErroConsole
 * @use Falha ao carregar uma área do console da plataforma.
 * @nao Telas da loja: ErrorState.
 * @exemplo <AreaErroConsole erro={lista.error} aoTentarDeNovo={() => void lista.refetch()} />
 */
export function AreaErroConsole({ erro, aoTentarDeNovo, semPermissao }: AreaErroConsoleProps) {
  if (erro instanceof ApiError && erro.isForbidden) {
    return <ErrorState titulo={semPermissao?.titulo ?? TITULO_PADRAO} descricao={semPermissao?.descricao ?? DESCRICAO_PADRAO} />
  }
  return <ErrorState aoTentarDeNovo={aoTentarDeNovo} />
}
