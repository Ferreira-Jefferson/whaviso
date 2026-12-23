import type { ConversaListaItem } from '@/shared/contracts/_generated/conversas'
import { Avatar, Badge, cn, ItemLista, SeloSuspeito } from '@/shared/ui'
import { formatarHora } from '@/shared/format'
import { previaLista, ROTULO_STATUS, TOM_STATUS } from '../estados'

const TOM_PONTO: Record<string, string> = {
  marca: 'bg-salvia',
  sucesso: 'bg-folha',
  neutro: 'bg-tinta-2',
}

interface Props {
  item: ConversaListaItem
  selecionada: boolean
  aoSelecionar: (id: string) => void
}

/** Linha da lista: cliente, previa da ultima mensagem, horario, estado e nao lidas. Sem telefone. */
export function ItemConversa({ item, selecionada, aoSelecionar }: Props) {
  const nome = item.cliente.nome ?? item.cliente.rotulo
  const ultima = item.ultima_mensagem
  const previa = ultima ? previaLista(ultima.previa, ultima.tipo) : 'Sem mensagens ainda'
  const saida = ultima?.direcao === 'saida'
  const temNaoLidas = item.nao_lidas > 0

  return (
    <ItemLista selecionado={selecionada} onClick={() => aoSelecionar(item.id)}>
      <Avatar nome={nome} className={cn('mt-0.5', selecionada && 'bg-cartao')} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate font-bold text-tinta">{nome}</span>
          {item.cliente_suspeito && <SeloSuspeito className="flex-none" />}
          <span className={cn('flex-none text-xs tabular-nums', temNaoLidas ? 'text-salvia' : 'text-tinta-2')}>
            {ultima ? formatarHora(ultima.criado_em) : ''}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-1.5">
          <span className={cn('min-w-0 flex-1 truncate text-miudo', temNaoLidas ? 'font-medium text-tinta' : 'text-tinta-2')}>
            {saida && <span className="font-normal text-tinta-2">Você: </span>}
            {previa}
          </span>
          {temNaoLidas && (
            <Badge tom="marca" className="min-w-5 flex-none justify-center bg-salvia px-1.5 py-0.5 text-mini leading-none tabular-nums text-papel">
              <span aria-hidden>{item.nao_lidas > 99 ? '99+' : item.nao_lidas}</span>
              <span className="sr-only">
                {item.nao_lidas} {item.nao_lidas === 1 ? 'mensagem não lida' : 'mensagens não lidas'}
              </span>
            </Badge>
          )}
        </span>
        <Badge className="mt-1.5 gap-1.5 py-0.5 pl-1.5 pr-2 text-mini">
          <span aria-hidden className={cn('size-2 rounded-full', TOM_PONTO[TOM_STATUS[item.status]])} />
          {ROTULO_STATUS[item.status]}
        </Badge>
      </span>
    </ItemLista>
  )
}
