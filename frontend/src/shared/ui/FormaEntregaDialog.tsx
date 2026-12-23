// Entregue pede a forma de pagamento num toque. A forma que o cliente informou vem marcada.
// Cada botão já confirma a entrega: não há segundo passo.
import { Dialog } from './Dialog'
import { Button } from './Button'
import { OPCOES_FORMA_PAGAMENTO, ROTULO_FIADO, type FormaPagamentoChave } from '../format'

export type FormaNaEntrega = FormaPagamentoChave | 'fiado'

interface Props {
  aberto: boolean
  codigo: string | null
  /** A forma que o cliente informou no pedido, se houver. */
  formaInformada: FormaPagamentoChave | null
  carregando?: boolean
  onEscolher: (forma: FormaNaEntrega) => void
  onCancelar: () => void
}

/**
 * @peca FormaEntregaDialog
 * @use Perguntar como o cliente pagou ao marcar o pedido como entregue.
 * @nao Outra confirmação: ConfirmDialog.
 * @exemplo <FormaEntregaDialog aberto codigo="A12" formaInformada={null} onEscolher={entregar} onCancelar={fechar} />
 */
export function FormaEntregaDialog({ aberto, codigo, formaInformada, carregando = false, onEscolher, onCancelar }: Props) {
  const opcoes: ReadonlyArray<{ value: FormaNaEntrega; label: string }> = [
    ...OPCOES_FORMA_PAGAMENTO.filter((o) => o.value !== 'outro'),
    { value: 'fiado', label: ROTULO_FIADO },
  ]
  return (
    <Dialog
      aberto={aberto}
      onFechar={onCancelar}
      titulo="Como o cliente pagou?"
      acoes={
        <Button variante="secondary" className="w-full" disabled={carregando} onClick={onCancelar}>
          Voltar
        </Button>
      }
    >
      <p>{codigo ? `Pedido ${codigo}. ` : ''}Toque na forma de pagamento para entregar.</p>
      <div className="mt-3 flex flex-col gap-2" role="group" aria-label="Forma de pagamento">
        {opcoes.map((o) => {
          const marcada = o.value === formaInformada
          return (
            <Button
              key={o.value}
              variante={marcada ? 'primary' : 'secondary'}
              className="w-full"
              disabled={carregando}
              aria-pressed={marcada}
              onClick={() => onEscolher(o.value)}
            >
              {marcada ? `${o.label} (informada)` : o.label}
            </Button>
          )
        })}
      </div>
    </Dialog>
  )
}
