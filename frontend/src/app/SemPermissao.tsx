// Tela padrão de acesso negado: a mesma para toda rota que o cargo de quem entrou não pode abrir.
import { Link } from 'react-router'
import { Lock } from 'lucide-react'
import { Button, EmptyState } from '@/shared/ui'
import { ROTA_INICIAL } from './rotas'

export function SemPermissao() {
  return (
    <EmptyState
      icone={<Lock className="size-8" strokeWidth={1.75} aria-hidden />}
      titulo="Sem permissão"
      descricao="O seu cargo não dá acesso a esta tela. Peça ao dono ou ao gerente da loja."
      acao={
        <Link to={ROTA_INICIAL}>
          <Button type="button">Ir para Pedidos</Button>
        </Link>
      }
    />
  )
}
