// Na edição do motoboy, diz o que muda em todas as lojas e o que é só desta. Some para quem tem uma loja só.
import { useTenant } from '@/shared/tenant'

export function AvisoMotoboyVariasLojas() {
  const { lojas } = useTenant()
  if (lojas.length < 2) return null
  return (
    <p className="rounded-input border border-linha bg-papel-2 px-3 py-2 text-sm text-tinta">
      Se ele entrega em mais de uma loja, trocar <strong>Pix, veículo ou placa</strong> vale em todas. A{' '}
      <strong>forma de pagamento</strong> (por entrega, diária ou fixo) vale só nesta loja, e apagar o Pix ou a placa também.
    </p>
  )
}
