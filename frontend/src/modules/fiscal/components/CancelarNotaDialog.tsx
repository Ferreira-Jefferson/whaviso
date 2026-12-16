// Cancelar uma NFC-e já emitida: pede o motivo (mínimo de 15 caracteres, regra da Sefaz) e mostra
// até quando dá para cancelar. A api confere o prazo de novo e o emissor pode recusar: a mensagem
// de recusa aparece aqui mesmo, no diálogo.
import { useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, Dialog, Field, Textarea, useToast } from '@/shared/ui'
import { formatarDataHora } from '@/shared/format'
import type { DocumentoFiscalDto } from '@/shared/contracts/_generated/fiscal'
import { useCancelarDocumento } from '../api'
import { MOTIVO_MINIMO } from '../estados'

export function CancelarNotaDialog({ documento, aoFechar }: { documento: DocumentoFiscalDto | null; aoFechar: () => void }) {
  // A chave faz o React descartar o motivo digitado de uma nota anterior.
  return (
    <Dialog aberto={documento != null} onFechar={aoFechar} titulo="Cancelar nota fiscal">
      {documento && <Corpo key={documento.id} documento={documento} aoFechar={aoFechar} />}
    </Dialog>
  )
}

function Corpo({ documento, aoFechar }: { documento: DocumentoFiscalDto; aoFechar: () => void }) {
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const cancelar = useCancelarDocumento()
  const { mostrarToast } = useToast()
  const tamanho = motivo.trim().length
  const curto = tamanho < MOTIVO_MINIMO

  function confirmar() {
    setErro(null)
    if (curto) return setErro(`Explique o motivo em pelo menos ${MOTIVO_MINIMO} caracteres.`)
    cancelar.mutate(
      { id: documento.id, motivo: motivo.trim() },
      {
        onSuccess: () => {
          mostrarToast(`Nota do pedido ${documento.pedido_codigo} cancelada.`, { tom: 'sucesso' })
          aoFechar()
        },
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível cancelar a nota. Tente de novo.'),
      },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-tinta-2">
        Cancelar a nota do pedido {documento.pedido_codigo} avisa a Sefaz. Não dá para desfazer.
        {documento.cancelavel_ate && <> Você pode cancelar até {formatarDataHora(documento.cancelavel_ate)}.</>}
      </p>
      <Field label="Motivo do cancelamento" dica={`Mínimo de ${MOTIVO_MINIMO} caracteres. Ex.: cliente desistiu do pedido.`}>
        <Textarea
          rows={3}
          value={motivo}
          maxLength={255}
          invalido={erro != null && curto}
          onChange={(e) => setMotivo(e.target.value)}
        />
      </Field>
      <span className="text-xs text-tinta-2">
        {tamanho} de {MOTIVO_MINIMO} caracteres no mínimo
      </span>
      {erro && <Banner tom="erro">{erro}</Banner>}
      <div className="flex flex-wrap gap-2">
        <Button variante="destructive" loading={cancelar.isPending} onClick={confirmar}>
          Cancelar nota
        </Button>
        <Button variante="secondary" disabled={cancelar.isPending} onClick={aoFechar}>
          Voltar
        </Button>
      </div>
    </div>
  )
}
