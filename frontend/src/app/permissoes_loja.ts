// Mapa único de permissão do painel: o que o cargo de quem entrou pode ver na loja ativa. A fonte é
// a grade viva do servidor (/acessos/minhas), que já traz o cargo. Menu, guarda de rota e telas leem
// daqui, então nenhuma tela compara `cargo === ...`. O servidor segue decidindo o acesso real (403).
import { useTenant } from '@/shared/tenant'
import { useMinhasPermissoes } from '@/modules/lojas/api'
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
