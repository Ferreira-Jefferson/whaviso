// Tela padrão de acesso negado: a mesma para toda rota que o cargo de quem entrou não pode abrir.
// O botão diz o destino real (a 1ª tela que o cargo abre) e o texto nunca manda a pessoa pedir a ela mesma.
import { Link } from 'react-router'
import { Lock } from 'lucide-react'
import { Button, EmptyState } from '@/shared/ui'
import { ROTA_INICIAL } from './rotas'

export interface DestinoSemPermissao {
  caminho: string
  rotulo: string
}

interface Props {
  /** Primeira tela que o cargo abre. Ausente: volta ao painel (rota inicial). */
  destino?: DestinoSemPermissao
  /** Cargo de quem entrou na loja ativa. O gerente não manda pedir ao gerente. */
  papel?: string
  /** `console`: a rota é da equipe da plataforma, não de cargo da loja. */
  area?: 'console'
}

function textoSemPermissao(papel?: string): string {
  const quem = papel === 'gerente' ? 'ao dono' : 'ao dono ou ao gerente'
  return `O seu cargo não dá acesso a esta tela. Peça ${quem} da loja.`
}

export function SemPermissao({ destino, papel, area }: Props = {}) {
  if (area === 'console') {
    return (
      <EmptyState
        icone={<Lock className="size-8" strokeWidth={1.75} aria-hidden />}
        titulo="Sem permissão"
        descricao="Esta área é da equipe da plataforma Whaviso (console). Ela não faz parte do painel da sua loja."
        acao={
          <Link to="/">
            <Button type="button">Ir para o painel da loja</Button>
          </Link>
        }
      />
    )
  }
  return (
    <EmptyState
      icone={<Lock className="size-8" strokeWidth={1.75} aria-hidden />}
      titulo="Sem permissão"
      descricao={textoSemPermissao(papel)}
      acao={
        <Link to={destino ? `/${destino.caminho}` : ROTA_INICIAL}>
          <Button type="button">{destino ? `Ir para ${destino.rotulo}` : 'Ir para o painel'}</Button>
        </Link>
      }
    />
  )
}
