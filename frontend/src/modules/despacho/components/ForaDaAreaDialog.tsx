// "Sair mesmo assim" de uma entrega fora da área: o dono confirma a taxa e o valor do motoboy antes de sair.
// A taxa vem da zona mais próxima e o valor do motoboy é o maior entre as zonas da loja. Os dois podem mudar aqui.
import { useState } from 'react'
import { Button, Dialog, MoneyInput } from '@/shared/ui'
import { formatarCentavos } from '@/shared/format'
import type { PedidoPronto } from '../api'

interface Props {
  pedido: PedidoPronto | null
  /** Entrega por aplicativo não paga o motoboy da loja: o campo de valor não aparece. */
  porAplicativo: boolean
  salvando: boolean
  erro?: string | null
  aoConfirmar: (taxaCentavos: number, valorMotoboyCentavos: number) => void
  aoFechar: () => void
}

export function ForaDaAreaDialog({ pedido, ...resto }: Props) {
  return (
    <Dialog aberto={pedido !== null} onFechar={resto.aoFechar} titulo="Entrega fora da área">
      {pedido && <Formulario key={pedido.pedido_id} pedido={pedido} {...resto} />}
    </Dialog>
  )
}

function Formulario({ pedido, porAplicativo, salvando, erro, aoConfirmar, aoFechar }: Omit<Props, 'pedido'> & { pedido: PedidoPronto }) {
  const sugestao = pedido.sugestao_fora_da_area
  // Zero entra como campo vazio (placeholder R$ 0,00), igual ao diálogo de taxa e valor do motoboy.
  const [taxa, setTaxa] = useState<number | null>(pedido.taxa_entrega_centavos || sugestao?.taxa_centavos || null)
  const [valor, setValor] = useState<number | null>(pedido.valor_motoboy_centavos || sugestao?.valor_motoboy_centavos || null)
  const subtotal = pedido.total_centavos - pedido.taxa_entrega_centavos
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        aoConfirmar(taxa ?? 0, porAplicativo ? pedido.valor_motoboy_centavos : (valor ?? 0))
      }}
    >
      <p>
        O pedido {pedido.codigo} está fora da área de entrega.
        {sugestao?.zona_nome ? ` A zona mais próxima é ${sugestao.zona_nome}.` : ''} Confira os valores antes de sair.
      </p>
      <label className="flex flex-col gap-1 text-sm font-medium text-tinta">
        Taxa de entrega (o cliente paga)
        <MoneyInput value={taxa} onChange={setTaxa} aria-label="Taxa de entrega" />
      </label>
      {!porAplicativo && (
        <label className="flex flex-col gap-1 text-sm font-medium text-tinta">
          Valor do motoboy por esta entrega
          <MoneyInput value={valor} onChange={setValor} aria-label="Valor do motoboy" />
        </label>
      )}
      <p className="tabular text-xs text-tinta-2">Total do pedido: {formatarCentavos(subtotal + (taxa ?? 0))}</p>
      {erro && <p role="alert" className="text-sm text-erro">{erro}</p>}
      <div className="flex flex-col gap-2">
        <Button type="submit" loading={salvando}>Sair mesmo assim</Button>
        <Button type="button" variante="secondary" onClick={aoFechar}>Voltar</Button>
      </div>
    </form>
  )
}
