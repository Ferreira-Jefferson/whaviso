// A baixa do fiado: escolhe a forma de pagamento e confirma. O caixa e a ficha do cliente abrem este mesmo diálogo.
import { useState } from 'react'
import { Button, Dialog, Select, useToast } from '@/shared/ui'
import { ApiError } from '@/shared/api_client'
import { formatarCentavos, OPCOES_FORMA_PAGAMENTO } from '@/shared/format'
import type { FiadoItem, FormaPagamento } from '@/shared/contracts/_generated/caixa'
import { useBaixaFiado } from './api'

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
          <Button variante="primary" className="w-full" loading={baixa.isPending} onClick={confirmar}>
            Confirmar baixa
          </Button>
          <Button variante="secondary" className="w-full" disabled={baixa.isPending} onClick={fechar}>
            Cancelar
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
          <Select value={forma} onChange={setForma} options={[...OPCOES_FORMA_PAGAMENTO]} ariaLabel="Forma de pagamento da baixa" />
          {erro && <p role="alert" className="text-sm text-barro-texto">{erro}</p>}
        </div>
      )}
    </Dialog>
  )
}
