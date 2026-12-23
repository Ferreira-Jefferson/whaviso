import { useState } from 'react'
import { formatarCentavos } from '@/shared/format'
import { Button, Dialog } from '@/shared/ui'

interface Props {
  codigo: string | null
  /** Cancelar o pedido em vez de marcar problema. */
  cancelamento?: boolean
  /** Sinal já recebido da encomenda. Ao cancelar, o dono precisa devolver esse valor. */
  sinalPagoCentavos?: number
  carregando: boolean
  erro: string | null
  aoConfirmar: (motivo: string) => void
  aoCancelar: () => void
}

/** Motivo e obrigatorio para marcar problema (regra do servidor e do banco). */
export function MotivoProblemaDialog({ codigo, cancelamento = false, sinalPagoCentavos = 0, carregando, erro, aoConfirmar, aoCancelar }: Props) {
  // O conteudo e remontado a cada abertura (key = codigo), entao o texto sempre comeca vazio.
  return (
    <Dialog
      aberto={codigo !== null}
      onFechar={aoCancelar}
      titulo={cancelamento ? `Cancelar ${codigo ?? ''}` : `Marcar ${codigo ?? ''} como problema`}
    >
      {codigo !== null && (
        <Formulario key={codigo} cancelamento={cancelamento} sinalPagoCentavos={sinalPagoCentavos} carregando={carregando} erro={erro} aoConfirmar={aoConfirmar} aoCancelar={aoCancelar} />
      )}
    </Dialog>
  )
}

function Formulario({ cancelamento = false, sinalPagoCentavos = 0, carregando, erro, aoConfirmar, aoCancelar }: Omit<Props, 'codigo'>) {
  const [motivo, setMotivo] = useState('')
  const limpo = motivo.trim()
  return (
    <>
      <p>
        {cancelamento
          ? 'Conte por que o pedido foi cancelado. O motivo, quem cancelou e a hora ficam no pedido.'
          : 'Conte o que aconteceu. O motivo fica visível para quem cuida do pedido.'}
      </p>
      {cancelamento && sinalPagoCentavos > 0 && (
        <p role="note" className="mt-2 rounded-input border border-ambar/40 bg-ambar/5 p-2.5 text-tinta">
          O cliente já pagou {formatarCentavos(sinalPagoCentavos)} de sinal. Esse valor precisa ser devolvido.
        </p>
      )}
      <textarea
        aria-label={cancelamento ? 'Motivo do cancelamento' : 'Motivo do problema'}
        value={motivo}
        maxLength={300}
        onChange={(e) => setMotivo(e.target.value)}
        className="mt-3 min-h-21 w-full resize-none rounded-input border border-linha-campo bg-papel p-2.5 text-tinta focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-salvia"
      />
      <p className="mt-1 text-right text-xs tabular-nums text-tinta-2" aria-hidden>
        {motivo.length}/300
      </p>
      {erro && (
        <p role="alert" className="mt-2 text-barro-texto">
          {erro}
        </p>
      )}
      <div className="mt-6 flex flex-col gap-2">
        <Button variante="destructive" loading={carregando} disabled={limpo.length === 0} onClick={() => aoConfirmar(limpo)}>
          {cancelamento ? 'Cancelar pedido' : 'Marcar como problema'}
        </Button>
        <Button variante="secondary" disabled={carregando} onClick={aoCancelar}>
          Voltar
        </Button>
      </div>
    </>
  )
}
