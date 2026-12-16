// O que o usuário pode nas zonas de entrega da loja ativa. Serve só para a tela não mentir: a api
// decide cada ação (403). Enquanto a grade não chega, libera tudo (como o menu), para não piscar.
import { useTenant } from '@/shared/tenant'
import { useMinhasPermissoes } from '../api'

export function useAcessoZonas(): { ver: boolean; gerir: boolean } {
  const { lojaAtiva } = useTenant()
  const { data } = useMinhasPermissoes(lojaAtiva != null)
  if (!data || !lojaAtiva) return { ver: true, gerir: true }
  const grade = new Set(data[lojaAtiva.id] ?? [])
  return { ver: grade.has('zonas_entrega:ver'), gerir: grade.has('zonas_entrega:gerir') }
}
