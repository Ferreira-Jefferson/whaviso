// Guarda de rota do painel: lê a permissão da rota no mapa único (rotas.ts + grade do servidor).
// Cargo sem a permissão vê "Sem permissão", nunca tela em branco nem erro solto. O servidor segue
// negando (403) o que o cargo não pode; isto só decide o que renderizar.
import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { Spinner } from '@/shared/ui'
import { useTenant } from '@/shared/tenant'
import { podeVerRota, ROTAS, ROTAS_SEM_LOJA, type RotaModulo } from './rotas'
import { usePermissoesLoja } from './permissoes_loja'
import { SemPermissao } from './SemPermissao'
import { useEhOperador } from './sonda_operador'

export function RotaGuardada({ rota, children }: { rota: RotaModulo; children: ReactNode }) {
  const { granted, carregando } = usePermissoesLoja()
  const { status, lojas, lojaAtiva } = useTenant()
  const operador = useEhOperador()
  if (!rota.permissao && !rota.permissaoQualquer) return <>{children}</>
  // Conta sem loja não tem grade para esperar: o cadastro da 1ª loja abre direto e o resto volta para ele.
  if (status === 'ok' && lojas.length === 0) {
    if (ROTAS_SEM_LOJA.includes(rota.caminho)) return <>{children}</>
    // Equipe da plataforma sem loja não tem restaurante para cadastrar: vai para o console (helena-r9-001).
    if (operador.isPending) {
      return (
        <div className="flex justify-center py-16 text-salvia">
          <Spinner className="size-6" />
        </div>
      )
    }
    return <Navigate to={operador.data === true ? '/plataforma' : '/lojas'} replace />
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
    const primeira = ROTAS.find((r) => r.pagina && !r.ocultoNoMenu && podeVerRota(r, granted))
    return <SemPermissao destino={primeira && { caminho: primeira.caminho, rotulo: primeira.rotulo }} papel={lojaAtiva?.papel} />
  }
  return <>{children}</>
}
