// Mapa único de permissão do painel: o que o cargo de quem entrou pode ver na loja ativa. A fonte é
// a grade viva do servidor (/acessos/minhas), que já traz o cargo. Menu, guarda de rota e telas leem
// daqui, então nenhuma tela compara `cargo === ...`. O servidor segue decidindo o acesso real (403).
import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTenant } from '@/shared/tenant'
import { RAIZ, useMinhasPermissoes } from '@/modules/lojas/api'
import { PERMISSAO_DONO } from './rotas'

/** Estado da grade: `carregando` até a primeira resposta; `granted` é null nesse período. */
export interface PermissoesLoja {
  granted: Set<string> | null
  carregando: boolean
  /** A grade falhou: quem usa deixa a tela abrir e o servidor decide (403). */
  erro: boolean
}

export function usePermissoesLoja(): PermissoesLoja {
  const { lojaAtiva, lojas } = useTenant()
  const { data, isError } = useMinhasPermissoes(lojaAtiva != null)
  if (!data || !lojaAtiva) return { granted: null, carregando: !isError, erro: isError }
  const grade = new Set(data[lojaAtiva.id] ?? [])
  // Chave sintética: itens que são só do dono da conta (ex.: Minha fatura). A api também nega (403).
  if (lojas.some((l) => l.papel === 'dono')) grade.add(PERMISSAO_DONO)
  return { granted: grade, carregando: false, erro: false }
}

/** Permissões da loja ativa. Devolve null enquanto a grade não chegou (o menu mostra tudo). */
export function usePermissoesLojaAtiva(): Set<string> | null {
  return usePermissoesLoja().granted
}

/** O cargo de quem entrou pode a permissão? Falso enquanto a grade carrega. */
export function usePode(permissao: string): boolean {
  const { granted } = usePermissoesLoja()
  return granted?.has(permissao) ?? false
}

/**
 * Mantém o acesso em dia sem F5, mesmo quando a api responde 200 (marcos-r15-001, marcos-r15-003).
 * - A grade é reconsultada a cada troca de rota: o cargo devolvido pela dona aparece no 1º clique,
 *   sem esperar um 403 (que só vem em rota que o cargo ainda não abre).
 * - Grade sem a loja ativa: o acesso foi removido (a api responde 200 com a grade vazia, sem 403).
 *   Reconsulta as lojas para sair do cabeçalho e mostrar o aviso de acesso removido.
 * Chame uma vez só, no shell.
 */
export function useAcessoEmDia(pathname: string): void {
  const qc = useQueryClient()
  const { lojaAtiva } = useTenant()
  const { data } = useMinhasPermissoes(lojaAtiva != null)
  const rotaAnterior = useRef(pathname)
  useEffect(() => {
    if (rotaAnterior.current === pathname) return
    rotaAnterior.current = pathname
    void qc.invalidateQueries({ queryKey: [RAIZ, 'minhas-permissoes'] })
  }, [pathname, qc])

  const lojaId = lojaAtiva?.id ?? null
  const reconsultadaPara = useRef<string | null>(null)
  useEffect(() => {
    if (!data || !lojaId) return
    if (lojaId in data) {
      reconsultadaPara.current = null
      return
    }
    // Uma vez por loja: se as lojas ainda a trouxerem, não entra em laço.
    if (reconsultadaPara.current === lojaId) return
    reconsultadaPara.current = lojaId
    void qc.invalidateQueries({ queryKey: [RAIZ] })
  }, [data, lojaId, qc])
}
