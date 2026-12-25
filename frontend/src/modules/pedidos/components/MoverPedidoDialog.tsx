import { AlertCircle, ArrowLeft, ArrowRight, MapPin, RotateCcw } from 'lucide-react'
import type { ColunaKanban, PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { Button, CartaoClicavel, cn, Dialog, LinkBotao } from '@/shared/ui'
import { etapasMover, type EtapaMover } from '../estados'

interface Props {
  card: PedidoCard | null
  ocupado: boolean
  aoEscolher: (status: ColunaKanban) => void
  aoCancelar: () => void
}

function textoIntro(card: PedidoCard): string {
  if (card.status === 'cancelado') return 'Este pedido está cancelado. Em que etapa ele volta ao fluxo?'
  if (card.status === 'problema') return 'Este pedido está com problema. Em que etapa ele volta ao fluxo?'
  return 'Para onde vai o pedido? Toque na etapa.'
}

const ROTULO_DIRECAO = { frente: 'Avançar', tras: 'Voltar', retomar: 'Retomar' } as const

function IconeEtapa({ etapa }: { etapa: EtapaMover }) {
  const Icone =
    etapa.situacao === 'atual' ? MapPin
    : etapa.status === 'problema' ? AlertCircle
    : etapa.direcao === 'retomar' ? RotateCcw
    : etapa.direcao === 'tras' ? ArrowLeft
    : ArrowRight
  return (
    <span
      className={cn(
        'inline-flex size-7 flex-none items-center justify-center rounded-pill',
        etapa.status === 'problema' ? 'bg-barro/10 text-barro'
        : etapa.direcao === 'tras' || etapa.situacao === 'sem_entregador' ? 'bg-papel-2 text-tinta-2'
        : 'bg-salvia/12 text-salvia',
      )}
    >
      <Icone className="size-4" aria-hidden />
    </span>
  )
}

/**
 * Seletor de etapa do pedido: o jeito de mover no celular (onde só uma coluna aparece) e a alternativa
 * ao arrastar no computador. Mostra todas as etapas na ordem do quadro, marca a atual e, quando falta
 * escolher quem entrega, diz o que fazer em vez de esconder a etapa. O que pode vem do servidor.
 */
export function MoverPedidoDialog({ card, ocupado, aoEscolher, aoCancelar }: Props) {
  return (
    <Dialog aberto={card !== null} onFechar={aoCancelar} titulo={card ? `Mover ${card.codigo}` : 'Mover'}>
      {card && (
        <div data-guia="pedidos.destinos" className="grid gap-2">
          <p>{textoIntro(card)}</p>
          <ul className="grid gap-2">
            {etapasMover(card).map((e) => (
              <li key={e.status}>
                {e.situacao === 'livre' && (
                  <CartaoClicavel
                    disabled={ocupado}
                    onClick={() => aoEscolher(e.status)}
                    className="min-h-12 cursor-pointer gap-2.5 rounded-input bg-papel px-3 py-2.5"
                  >
                    <IconeEtapa etapa={e} />
                    <span className="font-bold text-tinta">{e.titulo}</span>
                    {e.direcao && (
                      <span className="ml-auto text-xs font-bold uppercase tracking-wide text-tinta-2">{ROTULO_DIRECAO[e.direcao]}</span>
                    )}
                  </CartaoClicavel>
                )}
                {e.situacao === 'atual' && (
                  <div aria-current="step" className="flex min-h-12 items-center gap-2.5 rounded-input border border-salvia bg-salvia-claro/50 px-3 py-2.5">
                    <IconeEtapa etapa={e} />
                    <span className="font-bold text-tinta">{e.titulo}</span>
                    <span className="ml-auto text-xs font-bold text-salvia">Está aqui</span>
                  </div>
                )}
                {e.situacao === 'sem_entregador' && (
                  <div className="grid gap-2 rounded-input border border-dashed border-linha px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <IconeEtapa etapa={e} />
                      <span className="font-bold text-tinta-2">{e.titulo}</span>
                    </div>
                    <p className="text-sm text-tinta-2">Antes, escolha o motoboy ou a entrega por aplicativo.</p>
                    <LinkBotao para="/despacho" variante="secondary" tamanho="sm" className="justify-self-start">
                      Ir para Entregas
                    </LinkBotao>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Button variante="secondary" className="mt-2" onClick={aoCancelar}>
            Fechar
          </Button>
        </div>
      )}
    </Dialog>
  )
}
