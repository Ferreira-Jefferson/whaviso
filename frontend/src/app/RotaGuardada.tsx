// Guarda de rota do painel: lê a permissão da rota no mapa único (rotas.ts + grade do servidor).
// Cargo sem a permissão vê "Sem permissão", nunca tela em branco nem erro solto. O servidor segue
// negando (403) o que o cargo não pode; isto só decide o que renderizar.
import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { Spinner } from '@/shared/ui'
import { useTenant } from '@/shared/tenant'
import { chaveDaRota, podeVerRota, ROTAS, ROTAS_SEM_LOJA, type RotaModulo } from './rotas'
import { usePermissoesLoja } from './permissoes_loja'
import { SemPermissao } from './SemPermissao'

export function RotaGuardada({ rota, children }: { rota: RotaModulo; children: ReactNode }) {
  const { granted, carregando } = usePermissoesLoja()
  const { status, lojas, lojaAtiva } = useTenant()
  if (!chaveDaRota(rota) && !rota.permissaoQualquer) return <>{children}</>
  // Conta sem loja não tem grade para esperar: o cadastro da 1ª loja abre direto e o resto volta para ele.
  if (status === 'ok' && lojas.length === 0) {
    return ROTAS_SEM_LOJA.includes(rota.caminho) ? <>{children}</> : <Navigate to="/lojas" replace />
  }
  if (carregando) {
    return (
      <div className="flex justify-center py-16 text-salvia">
        <Spinner className="size-6" />
      </div>
    )
  }
  // Grade que falhou (granted nulo sem carregar): deixa abrir, o servidor decide.
  if (!podeVerRota(rota, granted)) {
    // O botão leva à primeira tela que o cargo realmente abre.
    const primeira = ROTAS.find((r) => r.pagina && !r.ocultoNoMenu && podeVerRota(r, granted))
    return <SemPermissao destino={primeira && { caminho: primeira.caminho, rotulo: primeira.rotulo }} papel={lojaAtiva?.papel} />
  }
  return <>{children}</>
}
