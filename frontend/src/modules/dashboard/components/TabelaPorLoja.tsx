// Quebra por loja da visão "Todas as lojas". A coluna Faturamento usa a mesma regra do cartão de
// resumo (pedidos entregues mais salão, sem taxa de entrega), então a soma das linhas fecha com o total.
import type { DashboardLoja } from '@/shared/contracts/_generated/dashboard'
import { BlocoPainel, TableResponsive, type ColunaTabela } from '@/shared/ui'
import { formatarCentavos } from '@/shared/format'

const dinheiro = (c: number | null | undefined) => (c == null ? '-' : formatarCentavos(c))

const valor = (texto: string | number) => <span className="tabular">{texto}</span>

const COLUNAS: ColunaTabela<DashboardLoja>[] = [
  { chave: 'loja', titulo: 'Loja', principal: true, render: (l) => l.loja_nome },
  { chave: 'pedidos', titulo: 'Pedidos', alinhar: 'direita', render: (l) => valor(l.total_pedidos) },
  { chave: 'entregues', titulo: 'Entregues', alinhar: 'direita', render: (l) => valor(l.entregues) },
  { chave: 'faturamento', titulo: 'Faturamento', alinhar: 'direita', render: (l) => valor(dinheiro(l.faturamento_realizado_centavos)) },
  {
    chave: 'salao',
    titulo: 'Do salão',
    alinhar: 'direita',
    render: (l) => <span className="tabular text-tinta-2">{dinheiro(l.faturamento_salao_centavos)}</span>,
  },
  { chave: 'ticket', titulo: 'Ticket médio (só pedidos)', alinhar: 'direita', render: (l) => valor(dinheiro(l.ticket_medio_centavos)) },
]

export function TabelaPorLoja({ linhas }: { linhas: DashboardLoja[] }) {
  return (
    <BlocoPainel titulo="Por loja" descricao="O faturamento do topo é a soma desta coluna: pedidos entregues mais o salão, sem taxa de entrega.">
      <TableResponsive legenda="Números por loja" colunas={COLUNAS} linhas={linhas} chaveLinha={(l) => l.loja_id} />
    </BlocoPainel>
  )
}
