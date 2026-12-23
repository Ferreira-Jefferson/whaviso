// Dialog do CONSOLE para pausar um número. O motivo é obrigatório: a ficha do número mostra
// motivo, autor e data a quem abrir depois (suporte, outro operador).
import { useEffect, useId, useState } from 'react'
import { Button, Dialog, Field, Textarea } from '@/shared/ui'

interface PausarNumeroDialogProps {
  aberto: boolean
  carregando: boolean
  onConfirmar: (motivo: string) => void
  onFechar: () => void
}

export function PausarNumeroDialog({ aberto, carregando, onConfirmar, onFechar }: PausarNumeroDialogProps) {
  const [motivo, setMotivo] = useState('')
  const idForm = useId()

  useEffect(() => {
    if (aberto) setMotivo('')
  }, [aberto])

  const limpo = motivo.trim()
  const podeEnviar = limpo.length >= 3 && !carregando

  return (
    <Dialog
      aberto={aberto}
      onFechar={carregando ? () => {} : onFechar}
      titulo="Pausar número"
      acoes={
        <>
          <Button
            variante="primary"
            className="w-full"
            loading={carregando}
            disabled={!podeEnviar}
            type="submit"
            form={idForm}
          >
            Pausar número
          </Button>
          <Button variante="secondary" className="w-full" disabled={carregando} onClick={onFechar}>
            Voltar
          </Button>
        </>
      }
    >
      <form
        id={idForm}
        className="flex flex-col gap-4 text-left"
        onSubmit={(e) => {
          e.preventDefault()
          if (podeEnviar) onConfirmar(limpo)
        }}
      >
        <p className="text-sm text-tinta-2">
          Com o número pausado, a loja para de enviar e receber mensagens por ele. Diga o motivo para o próximo
          operador entender.
        </p>
        <Field label="Motivo da pausa" dica="De 3 a 200 caracteres.">
          <Textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={200}
            rows={3}
            placeholder="Ex.: pedido do dono, suspeita de spam, troca de chip"
          />
        </Field>
      </form>
    </Dialog>
  )
}
