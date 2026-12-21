// A baixa do fiado: escolhe a forma de pagamento e confirma. O caixa e a ficha do cliente abrem este mesmo diálogo.
import { useState } from 'react'
import { Button, Dialog, Select, useToast } from '@/shared/ui'
import { ApiError } from '@/shared/api_client'
import { formatarCentavos } from '@/shared/format'
import type { FiadoItem, FormaPagamento } from '@/shared/contracts/_generated/caixa'
import { useBaixaFiado } from './api'

const FORMAS: ReadonlyArray<{ value: FormaPagamento; label: string }> = [
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'credito', label: 'Crédito' },
  { value: 'debito', label: 'Débito' },
  { value: 'pix', label: 'Pix' },
  { value: 'outro', label: 'Outro' },
]

export function BaixaFiadoDialog({ alvo, aoFechar }: { alvo: FiadoItem | null; aoFechar: () => void }) {
  const baixa = useBaixaFiado()
  const { mostrarToast } = useToast()
  const [forma, setForma] = useState<FormaPagamento>('dinheiro')
  const [erro, setErro] = useState<string | null>(null)

  function fechar() {
    setErro(null)
    setForma('dinheiro')
    aoFechar()
  }

  function confirmar() {
    if (!alvo) return
    setErro(null)
    baixa.mutate(
      { pedidoId: alvo.pedido_id, forma },
      {
        onSuccess: () => {
          fechar()
          mostrarToast('Baixa registrada. O valor entrou no caixa do dia.')
        },
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível dar baixa no fiado.'),
      },
    )
  }

  return (
    <Dialog
      aberto={alvo !== null}
      onFechar={fechar}
      titulo="Dar baixa no fiado"
      acoes={
        <>
          <Button variante="secondary" onClick={fechar}>
            Cancelar
          </Button>
          <Button variante="primary" onClick={confirmar} disabled={baixa.isPending}>
            Confirmar baixa
          </Button>
        </>
      }
    >
      {alvo && (
        <div className="grid gap-3">
          <p className="text-sm text-tinta-2">
            {alvo.cliente_nome ?? 'Cliente'} pagou o pedido {alvo.codigo}, de {formatarCentavos(alvo.total_centavos)}.
            Escolha a forma de pagamento.
          </p>
          <Select value={forma} onChange={setForma} options={[...FORMAS]} ariaLabel="Forma de pagamento da baixa" />
          {erro && <p role="alert" className="text-sm text-barro">{erro}</p>}
        </div>
      )}
    </Dialog>
  )
}
