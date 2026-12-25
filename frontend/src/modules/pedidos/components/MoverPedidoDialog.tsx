import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import type { ColunaKanban, PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { Button, CartaoClicavel, cn, Dialog, LinkBotao } from '@/shared/ui'
import { aguardaMotoboy, destinosMover } from '../estados'

interface Props {
  card: PedidoCard | null
  ocupado: boolean
  aoEscolher: (status: ColunaKanban) => void
  aoCancelar: () => void
}

function textoIntro(card: PedidoCard, destinos: ReturnType<typeof destinosMover>): string {
  if (aguardaMotoboy(card)) return 'Este pedido está pronto. Para sair, escolha o motoboy (ou entrega por aplicativo) na tela Entregas.'
  if (card.status === 'cancelado') return 'Este pedido está cancelado. Em que etapa ele volta ao fluxo?'
  if (card.status === 'problema') return 'Este pedido está com problema. Em que etapa ele volta ao fluxo?'
  return destinos.some((d) => d.direcao === 'tras') ? 'Para onde vai o pedido? Escolha qualquer etapa: dá para avançar ou voltar.' : 'Para onde vai o pedido?'
}

/**
 * Seletor de destino do pedido: o jeito de mover no mobile (onde so uma coluna aparece) e a
 * alternativa ao arrastar no desktop. Lista as etapas validas (do servidor), para frente e para
 * tras. 'Problema' fica de fora: tem botao proprio porque exige motivo.
 */
export function MoverPedidoDialog({ card, ocupado, aoEscolher, aoCancelar }: Props) {
  const destinos = card ? destinosMover(card) : []
  return (
    <Dialog aberto={card !== null} onFechar={aoCancelar} titulo={card ? `Mover ${card.codigo}` : 'Mover'}>
      {card && (
        <div data-guia="pedidos.destinos" className="grid gap-2">
          <p>{textoIntro(card, destinos)}</p>
          {aguardaMotoboy(card) && (
            <LinkBotao
              para="/despacho"
              variante="secondary"
              className="min-h-12 justify-start gap-2.5 rounded-input bg-papel px-3 font-bold"
            >
              <span className="inline-flex size-7 flex-none items-center justify-center rounded-pill bg-salvia/12 text-salvia">
                <ArrowRight className="size-4" aria-hidden />
              </span>
              Ir para Entregas
            </LinkBotao>
          )}
          {destinos.map((d) => {
            const frente = d.direcao === 'frente'
            const retomar = d.direcao === 'retomar'
            return (
              <CartaoClicavel
                key={d.status}
                disabled={ocupado}
                onClick={() => aoEscolher(d.status)}
                className="min-h-12 gap-2.5 rounded-input bg-papel px-3 py-2.5"
              >
                <span
                  className={cn(
                    'inline-flex size-7 flex-none items-center justify-center rounded-pill',
                    frente || retomar ? 'bg-salvia/12 text-salvia' : 'bg-papel-2 text-tinta-2',
                  )}
                >
                  {retomar ? <RotateCcw className="size-4" aria-hidden /> : frente ? <ArrowRight className="size-4" aria-hidden /> : <ArrowLeft className="size-4" aria-hidden />}
                </span>
                <span className="font-bold text-tinta">{d.titulo}</span>
                <span className="ml-auto text-xs font-bold uppercase tracking-wide text-tinta-2">{retomar ? 'Retomar' : frente ? 'Avançar' : 'Voltar'}</span>
              </CartaoClicavel>
            )
          })}
          <Button variante="secondary" className="mt-2" onClick={aoCancelar}>
            Fechar
          </Button>
        </div>
      )}
    </Dialog>
  )
}
