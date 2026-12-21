// Guarda de rota do console: o cargo do operador sem a permissão da tela vê "Sem permissão", nunca
// a tela com botões que a api nega. A grade vem de shared/permissoes; a chave, do mapa gerado da api.
import type { ReactNode } from 'react'
import { usePermissoesConsole } from '@/shared/permissoes'
import { Spinner } from '@/shared/ui'
import { chaveDoItemConsole, NAV_OPERADOR } from './rotas_console'
import { SemPermissao } from './SemPermissao'

export function RotaConsoleGuardada({ caminho, children }: { caminho: string; children: ReactNode }) {
  const { carregando, permissoes } = usePermissoesConsole()
  const item = NAV_OPERADOR.find((i) => i.caminho === caminho)
  if (!item) return <>{children}</>
  if (carregando) {
    return (
      <div className="flex justify-center py-16 text-salvia">
        <Spinner className="size-6" />
      </div>
    )
  }
  // Grade que falhou (nula): deixa abrir, a api decide.
  if (permissoes && !permissoes.has(chaveDoItemConsole(item))) {
    const primeira = NAV_OPERADOR.find((i) => permissoes.has(chaveDoItemConsole(i)))
    return <SemPermissao area="cargo-console" destino={primeira && { caminho: `plataforma/${primeira.caminho}`, rotulo: primeira.rotulo }} />
  }
  return <>{children}</>
}
