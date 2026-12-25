import { AlertCircle, ArrowLeftRight, Ban, Banknote, Bike, CalendarClock, Check, Clock, GripVertical, MapPin, ShoppingBag } from 'lucide-react'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { AlertaClienteSuspeito, Badge, BotaoIcone, Button, Card, cn } from '@/shared/ui'
import { formatarCentavos, formatarData, formatarHora, rotuloCliente, seloDaSituacao, textoPagamento } from '@/shared/format'
import { acoesDoCard, aguardaMotoboy, destinosMover, minutosDesde, ROTULO_ORIGEM, rotuloEntregador, rotuloTempo, textoSinalDoCard, centavosSemQuebra, temMover, textoRetirada, tomDoTempo } from '../estados'

interface Props {
  card: PedidoCard
  agora: number
  /** Card recem chegado ou alterado ao vivo. */
  destacado: boolean
  ocupado: boolean
  /** Este é o cartão que está sendo arrastado: fica apagado no lugar de origem. */
  emArraste?: boolean
  /** Sem a função, o botão some (o cargo não tem `pedidos:gerir`). */
  aoMarcarProblema?: (card: PedidoCard) => void
  aoCancelarPedido?: (card: PedidoCard) => void
  /** Abre o seletor de destino (avancar ou voltar). Sem a função, Mover e o arrastar somem (sem `pedidos:gerir`). */
  aoAbrirMover?: (card: PedidoCard) => void
  /** Abre a ficha completa do pedido (cliente, endereco, itens com opcoes, pagamento e troco). */
  aoAbrirDetalhe: (card: PedidoCard) => void
  aoArrastarInicio: (card: PedidoCard) => void
  aoArrastarFim: () => void
}

const TOM_TEMPO = { normal: 'text-tinta-2', atencao: 'text-ambar-texto', urgente: 'text-barro-texto' } as const

/** Comanda: codigo, cliente, modalidade, total e como mover (arrastar no desktop, botao Mover em qualquer lugar). */
export function CardPedido({ card, agora, destacado, ocupado, emArraste = false, aoMarcarProblema, aoCancelarPedido, aoAbrirMover, aoAbrirDetalhe, aoArrastarInicio, aoArrastarFim }: Props) {
  const retiradaTexto = textoRetirada(card, formatarHora)
  const acoes = acoesDoCard(card)
  const minutos = minutosDesde(card.criado_em, agora)
  const entregue = card.status === 'entregue'
  const tom = tomDoTempo(card.status, minutos)
  const entrega = card.modalidade === 'entrega'
  const itens = `${card.qtd_itens} ${card.qtd_itens === 1 ? 'item' : 'itens'}`
  const podeMover = aoAbrirMover != null && temMover(card)
  const arrastavel = aoAbrirMover != null && !ocupado && destinosMover(card).length > 0
  // A mão vale no cartão inteiro. O miolo é um botão, e botão não herda o cursor do cartão.
  const mao = arrastavel && 'md:cursor-grab md:active:cursor-grabbing'
  const pagamento = textoPagamento(card, formatarCentavos)
  const troco = card.troco_centavos
  // Pix pago confirmado pelo banco; Pix sem pagamento confirmado ainda espera o cliente.
  const seloPix = seloDaSituacao(card.situacao_pagamento)
  const maisItens = Math.max(0, card.itens.length - 4)

  return (
    <Card
      como="article"
      aria-label={`Pedido ${card.codigo}`}
      data-guia="pedidos.cartao"
      draggable={arrastavel}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', card.id)
        aoArrastarInicio(card)
      }}
      onDragEnd={aoArrastarFim}
      className={cn(
        'group relative p-0 transition-shadow',
        mao,
        emArraste && 'opacity-50',
        destacado
          ? 'border-salvia ring-2 ring-salvia shadow-elevado'
          : 'border-linha shadow-cartao',
      )}
    >
      {arrastavel && (
        <GripVertical
          aria-hidden
          className="pointer-events-none absolute right-0 top-3 hidden size-3.5 text-tinta-2 opacity-0 transition-opacity group-hover:opacity-70 md:block"
        />
      )}
      <button // kit-excecao: ações do CardPedido, composição só de pedidos (a área clicável é só o miolo do cartão)
        type="button"
        onClick={() => aoAbrirDetalhe(card)}
        aria-label={`Ver detalhes do pedido ${card.codigo}`}
        className={cn('block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-salvia', mao || 'cursor-pointer')}
      >
      {/* A loja não aparece aqui: o quadro só traz os pedidos da loja ativa, que já está no título.
          Na coluna estreita, o tempo longo ("1 h 14 min") desce para a linha de baixo, sem vazar do cartão. */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-3.5 pt-3">
        <span className="shrink-0 whitespace-nowrap font-display text-lg font-bold tabular-nums">{card.codigo}</span>
        <span className={cn('ml-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-miudo font-bold tabular-nums', TOM_TEMPO[tom])}>
          {entregue ? <Check className="size-[15px]" aria-hidden /> : <Clock className="size-[15px]" aria-hidden />}
          {rotuloTempo(minutos, entregue)}
        </span>
      </div>
      <p className="truncate px-3.5 pt-0.5 text-base font-bold">{rotuloCliente(card.cliente_nome)}</p>
      {card.cliente_suspeito && <AlertaClienteSuspeito motivo={card.cliente_suspeito_motivo} className="mx-3.5 mb-1 mt-1.5" />}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3.5 pb-3 pt-1 text-miudo text-tinta-2">
        <Badge tom={entrega ? 'revisao' : 'atencao'} className="gap-1.5 pl-1.5 pr-2.5 leading-4">
          {entrega ? <Bike className="size-[15px]" aria-hidden /> : <ShoppingBag className="size-[15px]" aria-hidden />}
          {entrega ? rotuloEntregador(card) : 'Retirada'}
        </Badge>
        {card.status === 'cancelado' && (
          <Badge tom="erro" className="gap-1 bg-barro/15 leading-4">
            <Ban className="size-[13px]" aria-hidden />
            Cancelado
          </Badge>
        )}
        <span>{itens}</span>
        <span>{ROTULO_ORIGEM[card.origem]}</span>
      </div>
      {retiradaTexto && (
        <p className="mx-3.5 mb-2 flex items-center gap-1.5 text-miudo font-bold text-tinta">
          <Check className="size-[15px] flex-none text-folha" aria-hidden />
          {retiradaTexto}
        </p>
      )}
      {card.agendado_para && (
        <p className="mx-3.5 mb-2 flex items-center gap-1.5 rounded-input bg-ambar-claro px-2.5 py-1.5 text-miudo font-bold text-ambar-texto">
          <CalendarClock className="size-[15px] flex-none" aria-hidden />
          Encomenda para {formatarData(card.agendado_para)} às {formatarHora(card.agendado_para)}
        </p>
      )}
      {card.itens.length > 0 && (
        <ul className="mx-3.5 mb-2 grid gap-1 text-miudo text-tinta">
          {card.itens.slice(0, 4).map((it, i) => (
            <li key={i}>
              <b className="tabular-nums">{it.quantidade}x</b> {it.nome}
              {it.opcoes.length > 0 && <span className="block pl-5 text-tinta-2">{it.opcoes.join(' · ')}</span>}
              {it.observacao && <span className="block pl-5 text-tinta-2">Obs.: {it.observacao}</span>}
            </li>
          ))}
          {maisItens > 0 && <li className="text-tinta-2">e mais {maisItens} {maisItens === 1 ? 'item' : 'itens'}</li>}
        </ul>
      )}
      {entrega && card.endereco_resumo && (
        <p className="mx-3.5 mb-2 flex gap-1.5 text-miudo text-tinta-2">
          <MapPin className="mt-0.5 size-[15px] flex-none" aria-hidden />
          <span>{card.endereco_resumo}</span>
        </p>
      )}
      <p className="mx-3.5 mb-2 flex gap-1.5 text-miudo font-bold text-tinta">
        <Banknote className="mt-0.5 size-[15px] flex-none text-tinta-2" aria-hidden />
        <span>
          {pagamento}
          {seloPix && (
            <Badge tom={seloPix === 'Pix pago' ? 'sucesso' : 'atencao'} className="ml-1.5 px-2 leading-4">
              {seloPix}
            </Badge>
          )}
          {troco != null && <span className="font-normal text-tinta-2"> (levar {formatarCentavos(troco)} de troco)</span>}
        </span>
      </p>
      {card.troco_insuficiente && (
        <p className="mx-3.5 mb-2 flex gap-2 rounded-input bg-ambar-claro px-2.5 py-2 text-miudo font-bold text-ambar-texto">
          <AlertCircle className="mt-0.5 size-[15px] flex-none" aria-hidden />
          <span>O troco é para menos que o total. Confirme o valor com o cliente.</span>
        </p>
      )}
      {card.agendado_para && card.sinal_centavos > 0 && (
        <p className="mx-3.5 mb-2 text-miudo text-tinta-2">
          {textoSinalDoCard(card.total_centavos, card.sinal_centavos, card.falta_receber_centavos, card.status, centavosSemQuebra, card.forma_pagamento ?? null)}
        </p>
      )}
      {card.observacao && (
        <p className="mx-3.5 mb-3 rounded-input bg-papel-2 px-2.5 py-1.5 text-miudo text-tinta">
          <b>Obs.:</b> {card.observacao}
        </p>
      )}
      {card.fora_da_area && (
        <p className="mx-3.5 mb-3 flex gap-2 rounded-input bg-ambar-claro px-2.5 py-2 text-miudo font-bold text-ambar-texto">
          <AlertCircle className="mt-0.5 size-[15px] flex-none" aria-hidden />
          <span>Fora da área de entrega: bairro sem zona, a taxa não veio de uma zona</span>
        </p>
      )}
      {aguardaMotoboy(card) && (
        <p className="mx-3.5 mb-3 text-miudo text-tinta-2">Pronto. Atribua um motoboy ou marque entrega por aplicativo na tela Entregas para sair.</p>
      )}
      </button>
      {(card.status === 'problema' || card.status === 'cancelado') && card.problema_motivo && (
        <p className="mx-3.5 mb-3 flex gap-2 rounded-input bg-barro/10 px-2.5 py-2 text-miudo text-barro-forte">
          <AlertCircle className="mt-0.5 size-[15px] flex-none" aria-hidden />
          <span>
            <b>{card.status === 'cancelado' ? 'Cancelado' : 'Motivo'}:</b> {card.problema_motivo}
            {card.problema_em && (
              <>
                {' '}
                em {formatarData(card.problema_em)} às {formatarHora(card.problema_em)}
              </>
            )}
          </span>
        </p>
      )}
      <div className="relative border-t-[1.5px] border-dashed border-linha">
        <span aria-hidden className="absolute -left-2 -top-2 size-3.5 rounded-full border border-linha bg-papel-2 [clip-path:inset(0_0_0_50%)]" />
        <span aria-hidden className="absolute -right-2 -top-2 size-3.5 rounded-full border border-linha bg-papel-2 [clip-path:inset(0_50%_0_0)]" />
      </div>
      <div className="flex flex-wrap items-center gap-2 py-2.5 pl-3.5 pr-2.5">
        <span className="whitespace-nowrap text-lg font-bold tabular-nums">{formatarCentavos(card.total_centavos)}</span>
        <div className="ml-auto flex flex-none gap-1.5 [&_button]:cursor-pointer">
          {acoes.problema && aoCancelarPedido && (
            <BotaoIcone
              variante="borda"
              rotulo={`Cancelar ${card.codigo}`}
              data-guia="pedidos.cancelar"
              disabled={ocupado}
              onClick={() => aoCancelarPedido(card)}
              className="border-barro/30 text-barro"
            >
              <Ban className="size-5" aria-hidden />
            </BotaoIcone>
          )}
          {acoes.problema && aoMarcarProblema && (
            <BotaoIcone
              variante="borda"
              rotulo={`Marcar ${card.codigo} como problema`}
              data-guia="pedidos.problema"
              disabled={ocupado}
              onClick={() => aoMarcarProblema(card)}
              className="border-barro/30 text-barro"
            >
              <AlertCircle className="size-5" aria-hidden />
            </BotaoIcone>
          )}
          {podeMover && (
            <Button
              variante="secondary"
              tamanho="sm"
              loading={ocupado}
              onClick={() => aoAbrirMover?.(card)}
              aria-label={`Mover pedido ${card.codigo}`}
              data-guia="pedidos.mover"
              className="min-h-11 gap-1.5 whitespace-nowrap px-3 text-sm"
            >
              {!ocupado && <ArrowLeftRight className="size-[15px]" aria-hidden />}
              Mover
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
