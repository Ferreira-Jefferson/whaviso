// Botão "Receber fiado" da ficha do cliente. Abre a mesma baixa do caixa (BaixaFiadoDialog).
// Com uma dívida só, abre a baixa direto. Com várias, o dono escolhe qual pedido recebe.
import { useState } from 'react'
import { Button, Dialog, MoneyText } from '@/shared/ui'
import { dataHoraPtBR } from '@/shared/format'
import type { FiadoItem } from '@/shared/contracts/_generated/caixa'
import { BaixaFiadoDialog } from './BaixaFiadoDialog'
import { useFiadoDoCliente } from './api'

export function ReceberFiado({ clienteId, temFiado }: { clienteId: string; temFiado: boolean }) {
  const dividas = useFiadoDoCliente(clienteId, temFiado)
  const [escolhendo, setEscolhendo] = useState(false)
  const [alvo, setAlvo] = useState<FiadoItem | null>(null)
  const itens = dividas.data?.itens ?? []

  if (!temFiado) return null

  function abrir() {
    if (itens.length === 1) setAlvo(itens[0]!)
    else setEscolhendo(true)
  }

  return (
    <>
      <Button variante="secondary" onClick={abrir} disabled={itens.length === 0}>
        Receber fiado
      </Button>
      <Dialog aberto={escolhendo} onFechar={() => setEscolhendo(false)} titulo="Qual pedido o cliente pagou?">
        <ul className="flex flex-col divide-y divide-linha">
          {itens.map((it) => (
            <li key={it.pedido_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-sm text-tinta-2">
                Pedido {it.codigo}, fiado em {dataHoraPtBR(it.fiado_em)}
              </span>
              <span className="flex items-center gap-2">
                <MoneyText centavos={it.total_centavos} className="text-sm text-tinta" />
                <Button
                  variante="secondary"
                  onClick={() => {
                    setEscolhendo(false)
                    setAlvo(it)
                  }}
                >
                  Dar baixa
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </Dialog>
      <BaixaFiadoDialog alvo={alvo} aoFechar={() => setAlvo(null)} />
    </>
  )
}
