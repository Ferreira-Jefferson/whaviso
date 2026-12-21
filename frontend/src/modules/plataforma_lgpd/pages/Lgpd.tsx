// Console do operador: pedidos de titular (LGPD). Hoje, anonimizar um cliente a pedido.
import { ErrorState, PageHeader, Skeleton } from '@/shared/ui'
import { AnonimizarCliente } from '../components/AnonimizarCliente'
import { usePermissoesConsole } from '@/shared/permissoes'

const PERMISSAO = 'lgpd:anonimizar' as const

export default function Lgpd() {
  const { carregando, permissoes } = usePermissoesConsole()
  const semPermissao = permissoes != null && !permissoes.has(PERMISSAO)
  return (
    <div>
      <PageHeader
        titulo="LGPD"
        descricao="Anonimize o titular em todas as lojas quando ele pedir, só pelo telefone. A operadora não vê os dados do cliente."
      />
      {carregando ? (
        <Skeleton className="h-40 max-w-xl" />
      ) : semPermissao ? (
        <ErrorState titulo="Acesso restrito" descricao="Seu cargo não anonimiza clientes. Peça ao admin da plataforma." />
      ) : (
        <AnonimizarCliente />
      )}
    </div>
  )
}
