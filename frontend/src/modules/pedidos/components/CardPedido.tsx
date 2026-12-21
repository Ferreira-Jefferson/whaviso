import { AlertCircle, ArrowLeftRight, Ban, Banknote, Bike, CalendarClock, Check, Clock, GripVertical, MapPin, ShoppingBag } from 'lucide-react'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { useTenant } from '@/shared/tenant'
import { AlertaClienteSuspeito, cn, Spinner } from '@/shared/ui'
import { formatarCentavos, formatarData, formatarHora, rotuloCliente, seloDaSituacao, textoPagamento } from '@/shared/format'
import { resumoEnderecoSemRepetir } from '../endereco_resumo'
import { acoesDoCard, aguardaMotoboy, destinosMover, minutosDesde, ROTULO_ORIGEM, rotuloEntregador, rotuloTempo, textoSinalDoCard, temMover, textoRetirada, tomDoTempo } from '../estados'

interface Props {
  card: PedidoCard
  agora: number
  /** Card recem chegado ou alterado ao vivo. */
  destacado: boolean
  ocupado: boolean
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

const TOM_TEMPO = { normal: 'text-tinta-2', atencao: 'text-[#8a5d14]', urgente: 'text-barro' } as const

const BTN =
  'inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-pill border border-linha bg-cartao px-3 text-sm font-bold ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia disabled:cursor-not-allowed disabled:opacity-60'

/** Comanda: codigo, cliente, modalidade, total e como mover (arrastar no desktop, botao Mover em qualquer lugar). */
export function CardPedido({ card, agora, destacado, ocupado, aoMarcarProblema, aoCancelarPedido, aoAbrirMover, aoAbrirDetalhe, aoArrastarInicio, aoArrastarFim }: Props) {
  const tenant = useTenant()
  // Os códigos (261215-001) repetem entre lojas: com mais de uma loja, o card diz de qual é.
  const lojaNome = tenant.lojas.length > 1 ? tenant.lojaAtiva?.nome : undefined
  const retiradaTexto = textoRetirada(card, formatarHora)
  const acoes = acoesDoCard(card)
  const minutos = minutosDesde(card.criado_em, agora)
  const entregue = card.status === 'entregue'
  const tom = tomDoTempo(card.status, minutos)
  const entrega = card.modalidade === 'entrega'
  const itens = `${card.qtd_itens} ${card.qtd_itens === 1 ? 'item' : 'itens'}`
  const podeMover = aoAbrirMover != null && temMover(card)
  const arrastavel = aoAbrirMover != null && destinosMover(card).length > 0
  const pagamento = textoPagamento(card, formatarCentavos)
  const troco = card.troco_centavos
  // Pix pago confirmado pelo banco; Pix sem pagamento confirmado ainda espera o cliente.
  const seloPix = seloDaSituacao(card.situacao_pagamento)
  const maisItens = Math.max(0, card.itens.length - 4)

  return (
    <article
      aria-label={`Pedido ${card.codigo}`}
      draggable={arrastavel}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', card.id)
        aoArrastarInicio(card)
      }}
      onDragEnd={aoArrastarFim}
      className={cn(
        'group relative rounded-card border bg-cartao transition-shadow',
        arrastavel && 'md:cursor-grab md:active:cursor-grabbing',
        destacado
          ? 'border-salvia shadow-[0_0_0_2px_var(--cor-primaria),0_8px_20px_-6px_rgba(32,50,42,0.18)]'
          : 'border-linha shadow-[0_1px_2px_rgba(32,50,42,0.05)]',
      )}
    >
      {arrastavel && (
        <GripVertical
          aria-hidden
          className="pointer-events-none absolute right-1 top-3 hidden size-4 text-tinta-2 opacity-0 transition-opacity group-hover:opacity-70 md:block"
        />
      )}
      <button
        type="button"
        onClick={() => aoAbrirDetalhe(card)}
        aria-label={`Ver detalhes do pedido ${card.codigo}`}
        className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-salvia"
      >
      <div className="flex items-baseline gap-2 px-3.5 pt-3">
        <span className="font-display text-[19px] font-bold tabular-nums">{card.codigo}</span>
        {lojaNome && <span className="truncate text-xs font-bold text-tinta-2">{lojaNome}</span>}
        <span className={cn('ml-auto inline-flex items-center gap-1.5 text-[13px] font-bold tabular-nums', TOM_TEMPO[tom])}>
          {entregue ? <Check className="size-[15px]" aria-hidden /> : <Clock className="size-[15px]" aria-hidden />}
          {rotuloTempo(minutos, entregue)}
        </span>
      </div>
      <p className="truncate px-3.5 pt-0.5 text-[15px] font-bold">{rotuloCliente(card.cliente_nome)}</p>
      {card.cliente_suspeito && <AlertaClienteSuspeito motivo={card.cliente_suspeito_motivo} className="mx-3.5 mb-1 mt-1.5" />}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3.5 pb-3 pt-1 text-[13px] text-tinta-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-pill py-0.5 pl-1.5 pr-2.5 text-xs font-bold',
            entrega ? 'bg-revisao-claro text-revisao' : 'bg-ambar-claro text-[#8a5d14]',
          )}
        >
          {entrega ? <Bike className="size-[15px]" aria-hidden /> : <ShoppingBag className="size-[15px]" aria-hidden />}
          {entrega ? rotuloEntregador(card) : 'Retirada'}
        </span>
        {card.status === 'cancelado' && (
          <span className="inline-flex items-center gap-1 rounded-pill bg-barro/15 px-2.5 py-0.5 text-xs font-bold text-barro">
            <Ban className="size-[13px]" aria-hidden />
            Cancelado
          </span>
        )}
        <span>{itens}</span>
        <span>{ROTULO_ORIGEM[card.origem]}</span>
      </div>
      {retiradaTexto && (
        <p className="mx-3.5 mb-2 flex items-center gap-1.5 text-[13px] font-bold text-tinta">
          <Check className="size-[15px] flex-none text-folha" aria-hidden />
          {retiradaTexto}
        </p>
      )}
      {card.agendado_para && (
        <p className="mx-3.5 mb-2 flex items-center gap-1.5 rounded-input bg-ambar-claro px-2.5 py-1.5 text-[13px] font-bold text-[#8a5d14]">
          <CalendarClock className="size-[15px] flex-none" aria-hidden />
          Encomenda para {formatarData(card.agendado_para)} às {formatarHora(card.agendado_para)}
        </p>
      )}
      {card.itens.length > 0 && (
        <ul className="mx-3.5 mb-2 grid gap-1 text-[13px] text-tinta">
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
        <p className="mx-3.5 mb-2 flex gap-1.5 text-[13px] text-tinta-2">
          <MapPin className="mt-0.5 size-[15px] flex-none" aria-hidden />
          <span>{resumoEnderecoSemRepetir(card.endereco_resumo)}</span>
        </p>
      )}
      <p className="mx-3.5 mb-2 flex gap-1.5 text-[13px] font-bold text-tinta">
        <Banknote className="mt-0.5 size-[15px] flex-none text-tinta-2" aria-hidden />
        <span>
          {pagamento}
          {seloPix && (
            <span className={cn('ml-1.5 rounded-pill px-2 py-0.5 text-xs font-bold', seloPix === 'Pix pago' ? 'bg-folha/15 text-folha' : 'bg-ambar-claro text-[#8a5d14]')}>
              {seloPix}
            </span>
          )}
          {troco != null && <span className="font-normal text-tinta-2"> (levar {formatarCentavos(troco)} de troco)</span>}
        </span>
      </p>
      {card.troco_insuficiente && (
        <p className="mx-3.5 mb-2 flex gap-2 rounded-input bg-ambar-claro px-2.5 py-2 text-[13px] font-bold text-[#8a5d14]">
          <AlertCircle className="mt-0.5 size-[15px] flex-none" aria-hidden />
          <span>O troco é para menos que o total. Confirme o valor com o cliente.</span>
        </p>
      )}
      {card.agendado_para && card.sinal_centavos > 0 && (
        <p className="mx-3.5 mb-2 text-[13px] text-tinta-2">
          {textoSinalDoCard(card.total_centavos, card.sinal_centavos, card.falta_receber_centavos, card.status, formatarCentavos, card.forma_pagamento ?? null)}
        </p>
      )}
      {card.observacao && (
        <p className="mx-3.5 mb-3 rounded-input bg-papel-2 px-2.5 py-1.5 text-[13px] text-tinta">
          <b>Obs.:</b> {card.observacao}
        </p>
      )}
      {card.fora_da_area && (
        <p className="mx-3.5 mb-3 flex gap-2 rounded-input bg-ambar-claro px-2.5 py-2 text-[13px] font-bold text-[#8a5d14]">
          <AlertCircle className="mt-0.5 size-[15px] flex-none" aria-hidden />
          <span>Fora da área de entrega: bairro sem zona, a taxa não veio de uma zona</span>
        </p>
      )}
      {aguardaMotoboy(card) && (
        <p className="mx-3.5 mb-3 text-[13px] text-tinta-2">Pronto. Atribua um motoboy ou marque entrega por aplicativo na tela Entregas para sair.</p>
      )}
      </button>
      {(card.status === 'problema' || card.status === 'cancelado') && card.problema_motivo && (
        <p className="mx-3.5 mb-3 flex gap-2 rounded-input bg-barro/10 px-2.5 py-2 text-[13px] text-[#7c3a29]">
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
      <div className="flex items-center gap-2 py-2.5 pl-3.5 pr-2.5">
        <span className="whitespace-nowrap text-[17px] font-bold tabular-nums">{formatarCentavos(card.total_centavos)}</span>
        <div className="ml-auto flex flex-none gap-1.5">
          {acoes.problema && aoCancelarPedido && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => aoCancelarPedido(card)}
              aria-label={`Cancelar ${card.codigo}`}
              className={cn(BTN, 'w-11 border-barro/30 px-0 text-barro')}
            >
              <Ban className="size-5" aria-hidden />
            </button>
          )}
          {acoes.problema && aoMarcarProblema && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => aoMarcarProblema(card)}
              aria-label={`Marcar ${card.codigo} como problema`}
              className={cn(BTN, 'w-11 border-barro/30 px-0 text-barro')}
            >
              <AlertCircle className="size-5" aria-hidden />
            </button>
          )}
          {podeMover && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => aoAbrirMover?.(card)}
              aria-label={`Mover pedido ${card.codigo}`}
              className={cn(BTN, 'gap-1.5 px-3')}
            >
              {ocupado ? <Spinner /> : <ArrowLeftRight className="size-[15px]" aria-hidden />}
              Mover
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
