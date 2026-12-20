import { MoneyText } from '@/shared/ui'

/** Quanto o cliente ainda deve no fiado (sem baixa e sem pedido cancelado). */
export function FiadoEmAberto({ centavos }: { centavos: number }) {
  const deve = centavos > 0
  return (
    <div className="flex items-center justify-between gap-3 rounded-input border border-linha bg-papel-2 px-3 py-2 text-sm">
      <span className="text-tinta-2">Fiado em aberto</span>
      {deve ? (
        <span className="font-semibold text-tinta">
          <MoneyText centavos={centavos} />
        </span>
      ) : (
        <span className="text-tinta-2">Nada a pagar</span>
      )}
    </div>
  )
}
