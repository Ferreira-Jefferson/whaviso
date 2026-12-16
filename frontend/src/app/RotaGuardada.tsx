// Guarda de rota do painel: lê a permissão da rota no mapa único (rotas.ts + grade do servidor).
// Cargo sem a permissão vê "Sem permissão", nunca tela em branco nem erro solto. O servidor segue
// negando (403) o que o cargo não pode; isto só decide o que renderizar.
import type { ReactNode } from 'react'
import { Spinner } from '@/shared/ui'
import { podeVerRota, type RotaModulo } from './rotas'
import { usePermissoesLoja } from './permissoes_loja'
import { SemPermissao } from './SemPermissao'

export function RotaGuardada({ rota, children }: { rota: RotaModulo; children: ReactNode }) {
  const { granted, carregando } = usePermissoesLoja()
  if (!rota.permissao && !rota.permissaoQualquer) return <>{children}</>
  if (carregando) {
    return (
      <div className="flex justify-center py-16 text-salvia">
        <Spinner className="size-6" />
      </div>
    )
  }
  // Grade que falhou (granted nulo sem carregar): deixa abrir, o servidor decide.
  if (!podeVerRota(rota, granted)) return <SemPermissao />
  return <>{children}</>
}
