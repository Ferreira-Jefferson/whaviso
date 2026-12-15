// Quebra por loja da visão "Todas as lojas". A coluna Faturamento usa a mesma regra do cartão de
// resumo (pedidos entregues mais salão, sem taxa de entrega), então a soma das linhas fecha com o total.
import type { DashboardLoja } from '@/shared/contracts/_generated/dashboard'
import { formatarCentavos } from '@/shared/format'
import { Secao } from './Secao'

const dinheiro = (c: number | null | undefined) => (c == null ? '-' : formatarCentavos(c))

export function TabelaPorLoja({ linhas }: { linhas: DashboardLoja[] }) {
  return (
    <Secao titulo="Por loja" descricao="O faturamento do topo é a soma desta coluna: pedidos entregues mais o salão, sem taxa de entrega.">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-tinta-2">
              <th className="py-1 pr-3 font-normal">Loja</th>
              <th className="px-3 py-1 text-right font-normal">Pedidos</th>
              <th className="px-3 py-1 text-right font-normal">Entregues</th>
              <th className="px-3 py-1 text-right font-normal">Faturamento</th>
              <th className="px-3 py-1 text-right font-normal">Do salão</th>
              <th className="py-1 pl-3 text-right font-normal">Ticket médio (só pedidos)</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.loja_id} className="border-t border-papel-2">
                <td className="py-2 pr-3 text-tinta">{l.loja_nome}</td>
                <td className="tabular px-3 py-2 text-right">{l.total_pedidos}</td>
                <td className="tabular px-3 py-2 text-right">{l.entregues}</td>
                <td className="tabular px-3 py-2 text-right">{dinheiro(l.faturamento_realizado_centavos)}</td>
                <td className="tabular px-3 py-2 text-right text-tinta-2">{dinheiro(l.faturamento_salao_centavos)}</td>
                <td className="tabular py-2 pl-3 text-right">{dinheiro(l.ticket_medio_centavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Secao>
  )
}
