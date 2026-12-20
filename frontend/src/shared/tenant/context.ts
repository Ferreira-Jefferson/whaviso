import { createContext, useContext } from 'react'
import type { LojaResumo } from './contratos'

export interface TenantState {
  lojas: LojaResumo[]
  /** Loja ativa (null enquanto carrega ou quando o usuario nao tem loja). */
  lojaAtiva: LojaResumo | null
  status: 'carregando' | 'erro' | 'ok'
  /** Enquanto /lojas carrega: ha loja salva semeando o x-loja-id, entao a pagina pode montar ja. */
  lojaSemeada?: boolean
  /** O usuário já teve loja neste aparelho (há loja salva) e agora a lista veio vazia: o acesso foi removido. */
  perdeuAcesso?: boolean
  erro: Error | null
  /**
   * Última troca de loja feita depois do carregamento (null antes de qualquer troca). Fica no provider,
   * que não remonta, para o aviso do seletor sobreviver à remontagem do shell (tania-r11-001).
   */
  trocaLoja?: { nome: string; em: number } | null
  /** Troca a loja ativa e limpa o cache de queries (exceto a lista de lojas). */
  selecionarLoja: (id: string) => void
  recarregar: () => void
}

export const TenantContext = createContext<TenantState | null>(null)

export function useTenant(): TenantState {
  const ctx = useContext(TenantContext)
  if (!ctx) throw new Error('useTenant deve ser usado dentro de <TenantProvider>.')
  return ctx
}

/** Loja ativa; null se ainda nao ha. */
export function useLojaAtiva(): LojaResumo | null {
  return useTenant().lojaAtiva
}

/**
 * Título da tela com o nome da loja ("Cardápio · Kenji Sushi Bar") quando a conta tem mais de
 * uma loja: o dono precisa saber de qual loja é a tela. Com uma loja só, o título fica puro.
 * Passe `mostrar: false` para telas que estão somando todas as lojas.
 */
export function useTituloComLoja(base: string, mostrar = true): string {
  const { lojas, lojaAtiva } = useTenant()
  return mostrar && lojas.length > 1 && lojaAtiva ? `${base} · ${lojaAtiva.nome}` : base
}
