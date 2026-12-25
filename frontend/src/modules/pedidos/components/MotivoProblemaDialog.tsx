import { useState } from 'react'
import { formatarCentavos } from '@/shared/format'
import { Banner, Button, Dialog, Textarea } from '@/shared/ui'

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
        <Banner tom="atencao" className="mt-2">
          O cliente já pagou {formatarCentavos(sinalPagoCentavos)} de sinal. Esse valor precisa ser devolvido.
        </Banner>
      )}
      <Textarea
        data-guia="pedidos.motivo"
        aria-label={cancelamento ? 'Motivo do cancelamento' : 'Motivo do problema'}
        value={motivo}
        maxLength={300}
        rows={3}
        onChange={(e) => setMotivo(e.target.value)}
        className="mt-3 min-h-21 resize-none bg-papel p-2.5"
      />
      <p className="mt-1 text-right text-xs tabular-nums text-tinta-2" aria-hidden>
        {motivo.length}/300
      </p>
      {erro && (
        <Banner tom="erro" className="mt-2">
          {erro}
        </Banner>
      )}
      <div className="mt-6 flex flex-col gap-2">
        <Button data-guia="pedidos.motivo-confirmar" variante="destructive" loading={carregando} disabled={limpo.length === 0} onClick={() => aoConfirmar(limpo)}>
          {cancelamento ? 'Cancelar pedido' : 'Marcar como problema'}
        </Button>
        <Button variante="secondary" disabled={carregando} onClick={aoCancelar}>
          Voltar
        </Button>
      </div>
    </>
  )
}
