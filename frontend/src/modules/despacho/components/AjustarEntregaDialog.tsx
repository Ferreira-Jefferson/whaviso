// Entrega fora da área não tem zona, então chega com taxa e repasse zerados. O dono define aqui
// a taxa que o cliente paga e o valor que o motoboy recebe por esta entrega.
import { useState } from 'react'
import { Button, Dialog, MoneyInput } from '@/shared/ui'
import { formatarCentavos } from '@/shared/format'
import type { PedidoPronto } from '../api'

interface Props {
  pedido: PedidoPronto | null
  salvando: boolean
  erro?: string | null
  aoSalvar: (taxaCentavos: number, valorMotoboyCentavos: number) => void
  aoFechar: () => void
}

export function AjustarEntregaDialog({ pedido, salvando, erro, aoSalvar, aoFechar }: Props) {
  return (
    <Dialog aberto={pedido !== null} onFechar={aoFechar} titulo="Taxa e valor do motoboy">
      {pedido && <Formulario key={pedido.pedido_id} pedido={pedido} salvando={salvando} erro={erro} aoSalvar={aoSalvar} aoFechar={aoFechar} />}
    </Dialog>
  )
}

function Formulario({ pedido, salvando, erro, aoSalvar, aoFechar }: Omit<Props, 'pedido'> & { pedido: PedidoPronto }) {
  // Zero entra como campo vazio (placeholder R$ 0,00): o campo com foco mostraria "0" e o outro "R$ 0,00".
  const [taxa, setTaxa] = useState<number | null>(pedido.taxa_entrega_centavos || null)
  const [valor, setValor] = useState<number | null>(pedido.valor_motoboy_centavos || null)
  const subtotal = pedido.total_centavos - pedido.taxa_entrega_centavos
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        aoSalvar(taxa ?? 0, valor ?? 0)
      }}
    >
      <p>
        O pedido {pedido.codigo} está fora da área de entrega, então não tem taxa nem repasse. Defina os dois valores
        antes de o pedido sair.
      </p>
      <label className="flex flex-col gap-1 text-sm font-medium text-tinta">
        Taxa de entrega (o cliente paga)
        <MoneyInput value={taxa} onChange={setTaxa} aria-label="Taxa de entrega" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-tinta">
        Valor do motoboy por esta entrega
        <MoneyInput value={valor} onChange={setValor} aria-label="Valor do motoboy" />
      </label>
      <p className="tabular text-xs text-tinta-2">Total do pedido: {formatarCentavos(subtotal + (taxa ?? 0))}</p>
      {erro && <p role="alert" className="text-sm text-erro">{erro}</p>}
      <div className="flex flex-col gap-2">
        <Button type="submit" loading={salvando}>Salvar</Button>
        <Button type="button" variante="secondary" onClick={aoFechar}>Cancelar</Button>
      </div>
    </form>
  )
}
