// Card de um pedido que já saiu em entrega avulsa (sem corrida): quem está levando, para onde,
// como o cliente paga e quanto de troco o entregador leva. É o que o dono consulta quando o
// motoboy liga da rua ("para quem é o troco de R$ 100?").
import { Banknote, Bike, MapPin } from 'lucide-react'
import { formatarCentavos } from '@/shared/format'
import { Badge, Button, Card } from '@/shared/ui'
import type { PedidoPronto } from '../api'
import { ROTULO_ORIGEM, textoPagamento, trocoALevar, trocoInsuficiente } from '../estados'

interface Props {
  pedido: PedidoPronto
  /** Nome da loja, mostrado só quando a conta tem mais de uma (os códigos repetem entre lojas). */
  lojaNome?: string
  /** Fecha o pedido: o entregador avisou que entregou. */
  aoEntregue: () => void
  entregando?: boolean
}

export function PedidoNaRuaCard({ pedido, lojaNome, aoEntregue, entregando = false }: Props) {
  const destino = [pedido.endereco.resumo, pedido.endereco.bairro].filter(Boolean).join(' · ')
  const troco = trocoALevar(pedido)
  const quem = pedido.por_aplicativo ? 'Entregador de aplicativo' : (pedido.motoboy_nome ?? 'Motoboy não informado')

  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-base font-medium text-tinta">
            Pedido {pedido.codigo}
            <Badge tom="marca">Na rua</Badge>
            <Badge tom="neutro">{ROTULO_ORIGEM[pedido.origem]}</Badge>
            {pedido.fora_da_area && <Badge tom="atencao">Fora da área</Badge>}
          </span>
          {(lojaNome || pedido.cliente_nome) && (
            <span className="text-sm text-tinta-2">{[lojaNome, pedido.cliente_nome].filter(Boolean).join(' · ')}</span>
          )}
          <span className="flex items-start gap-1 text-sm text-tinta-2">
            <MapPin className="mt-0.5 size-3.5 flex-none" aria-hidden />
            <span className="min-w-0 break-words">{destino || 'Endereço não informado'}</span>
          </span>
        </span>
        <span className="tabular flex-none text-sm font-medium text-tinta">{formatarCentavos(pedido.total_centavos)}</span>
      </div>
      <p className="flex gap-1.5 text-sm font-medium text-tinta">
        <Bike className="mt-0.5 size-3.5 flex-none text-tinta-2" aria-hidden />
        <span>Com {quem}</span>
      </p>
      <p className="flex gap-1.5 text-sm font-medium text-tinta">
        <Banknote className="mt-0.5 size-3.5 flex-none text-tinta-2" aria-hidden />
        <span>
          {textoPagamento(pedido, formatarCentavos)}
          {troco != null && <span className="font-bold text-ambar"> (levar {formatarCentavos(troco)} de troco)</span>}
        </span>
      </p>
      {trocoInsuficiente(pedido) && (
        <p className="text-sm font-bold text-ambar">O troco é para menos que o total. Confirme o valor com o cliente.</p>
      )}
      <div className="flex">
        <Button loading={entregando} onClick={aoEntregue} aria-label={`Entregue, pedido ${pedido.codigo}`}>
          Entregue
        </Button>
      </div>
    </Card>
  )
}
