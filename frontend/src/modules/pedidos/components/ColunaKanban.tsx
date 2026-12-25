import { useState } from 'react'
import type { ColunaKanban as Coluna, PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { Badge, cn, Recolhivel } from '@/shared/ui'
import { CardPedido } from './CardPedido'

const FIO: Record<string, string> = {
  novo: 'bg-salvia',
  em_preparo: 'bg-ambar',
  pronto: 'bg-salvia',
  saiu_entrega: 'bg-revisao',
  entregue: 'bg-folha',
  problema: 'bg-barro',
}

interface Props {
  chave: Coluna
  titulo: string
  itens: readonly PedidoCard[]
  temMais: boolean
  /** No mobile so a coluna ativa aparece; no desktop todas. */
  ativaNoMobile: boolean
  agora: number
  destacados: ReadonlySet<string>
  ocupadoId: string | null
  /** Card sendo arrastado (desktop); define se esta coluna aceita o drop. */
  arrastando: PedidoCard | null
  aoSoltar: (chave: Coluna) => void
  aoAbrirMover?: (card: PedidoCard) => void
  aoAbrirDetalhe: (card: PedidoCard) => void
  aoArrastarInicio: (card: PedidoCard) => void
  aoArrastarFim: () => void
  aoMarcarProblema?: (card: PedidoCard) => void
  aoCancelarPedido?: (card: PedidoCard) => void
  /** Só na coluna Problema: pedidos cancelados ficam à parte, fora da contagem de problemas. */
  cancelados?: readonly PedidoCard[]
}

export function ColunaKanban({
  chave,
  titulo,
  itens,
  temMais,
  ativaNoMobile,
  agora,
  destacados,
  ocupadoId,
  arrastando,
  aoSoltar,
  aoAbrirMover,
  aoAbrirDetalhe,
  aoArrastarInicio,
  aoArrastarFim,
  aoMarcarProblema,
  aoCancelarPedido,
  cancelados = [],
}: Props) {
  const problema = chave === 'problema'
  const [sobre, setSobre] = useState(false)
  // Toda outra coluna recebe o cartão. Se o servidor não permite a etapa, a tela explica por quê ao soltar:
  // antes o cartão voltava ao lugar sem dizer nada, e parecia defeito.
  const recebe = arrastando != null && arrastando.status !== chave
  const aceita = recebe && arrastando.destinos.includes(chave)

  const renderCard = (c: PedidoCard) => (
      <CardPedido
        key={c.id}
        card={c}
        agora={agora}
        destacado={destacados.has(c.id)}
        ocupado={ocupadoId === c.id}
        emArraste={arrastando?.id === c.id}
        aoMarcarProblema={aoMarcarProblema}
        aoCancelarPedido={aoCancelarPedido}
        aoAbrirMover={aoAbrirMover}
        aoAbrirDetalhe={aoAbrirDetalhe}
        aoArrastarInicio={aoArrastarInicio}
        aoArrastarFim={aoArrastarFim}
      />
    )

  return (
    <section
      id={`coluna-${chave}`}
      aria-label={titulo}
      data-guia="pedidos.coluna"
      onDragOver={(e) => {
        if (!recebe) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        if (!sobre) setSobre(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSobre(false)
      }}
      onDrop={(e) => {
        setSobre(false)
        if (!recebe) return
        e.preventDefault()
        aoSoltar(chave)
      }}
      className={cn(
        'min-w-0 flex-col md:flex md:min-h-50 md:rounded-card md:border md:transition-colors',
        ativaNoMobile ? 'flex' : 'hidden',
        problema ? 'md:border-barro/20 md:bg-barro-claro' : 'md:border-linha md:bg-papel-2',
        aceita && !sobre && 'md:border-salvia/50',
        sobre && aceita && 'md:border-salvia md:bg-salvia/5 md:ring-2 ring-salvia',
        sobre && recebe && !aceita && 'md:border-ambar md:ring-2 ring-ambar',
      )}
    >
      <header className="relative hidden items-center gap-2 border-b border-linha px-3.5 pb-2.5 pt-3 md:flex">
        <span aria-hidden className={cn('absolute -top-px left-3.5 h-[3px] w-9 rounded-b-pill', FIO[chave])} />
        <h2 className="font-sans text-base font-bold">{titulo}</h2>
        <Badge
          tom={problema && itens.length > 0 ? 'erro' : 'neutro'}
          className={cn(
            'ml-auto min-w-6.5 justify-center border px-2 text-miudo tabular-nums',
            problema && itens.length > 0 ? 'border-barro/25' : 'border-linha bg-cartao',
          )}
        >
          {itens.length}
          {temMais ? '+' : ''}
        </Badge>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 md:p-2.5">
        {itens.length === 0 && (
          <p className={cn('rounded-card border border-dashed border-linha px-2 py-7 text-center text-sm text-tinta-2', sobre && aceita && 'md:border-salvia md:text-salvia')}>
            {sobre && aceita ? 'Solte aqui' : 'Nenhum pedido aqui'}
          </p>
        )}
        {itens.map(renderCard)}
        {cancelados.length > 0 && (
          <Recolhivel
            titulo={`Cancelados (${cancelados.length})`}
            className="rounded-card border border-linha bg-cartao/60 p-2"
            classNameTitulo="min-h-11 font-bold"
          >
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">{cancelados.map(renderCard)}</div>
          </Recolhivel>
        )}
        {temMais && <p className="px-2 py-2 text-center text-sm text-tinta-2">Mostrando os mais recentes</p>}
      </div>
    </section>
  )
}
