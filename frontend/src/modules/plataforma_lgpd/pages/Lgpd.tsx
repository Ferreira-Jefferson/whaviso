// Console do operador: pedidos de titular (LGPD). Hoje, anonimizar um cliente a pedido.
import { PageHeader } from '@/shared/ui'
import { AnonimizarCliente } from '../components/AnonimizarCliente'

export default function Lgpd() {
  return (
    <div>
      <PageHeader
        titulo="LGPD"
        descricao="Anonimize o cliente de uma loja quando ele pedir. A operadora não vê os dados do cliente."
      />
      <AnonimizarCliente />
    </div>
  )
}
