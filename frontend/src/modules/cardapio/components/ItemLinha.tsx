// Uma linha de item dentro da categoria: nome, preco, estado e acoes (ligar/desligar, editar).
import { Copy, Pencil } from 'lucide-react'
import { formatarCentavos, rotuloPrecoItem } from '@/shared/format'
import { Badge, Button, Switch, cn } from '@/shared/ui'
import type { ItemResolvido } from '@/shared/contracts/_generated/cardapio'
import { rotuloProgramacao } from '../ligacoes'

interface Props {
  item: ItemResolvido
  ocupado: boolean
  aoAlternar: (item: ItemResolvido, ligado: boolean) => void
  /** Ausente quando o cargo não edita o cardápio. */
  aoEditar?: (item: ItemResolvido) => void
  /** Ausente quando a conta tem uma loja so (nao ha para onde copiar). */
  aoCopiar?: (item: ItemResolvido) => void
}

/** Item com preço próprio e tamanhos que somam: lista o total de cada tamanho (patricia-r12-003). Vazio nos demais casos. */
export function totaisPorTamanho(item: ItemResolvido): string[] {
  if (item.preco_centavos <= 0) return []
  const grupo = item.grupos.find((g) => g.tipo === 'tamanho' && g.aplica_a_opcao_id === null && g.opcoes.some((o) => o.preco_centavos > 0))
  if (!grupo) return []
  return grupo.opcoes
    .filter((o) => o.disponivel !== false)
    .map((o) => `${o.nome} ${formatarCentavos(item.preco_centavos + o.preco_centavos)}`)
}

export function ItemLinha({ item, ocupado, aoAlternar, aoEditar, aoCopiar }: Props) {
  const esgotado = item.ativo && !item.disponivel
  const apagado = !item.disponivel
  // Esgotado por horário ("Acabou hoje"): a equipe pode voltar a vender antes de amanhã.
  const esgotadoPorHorario = esgotado && !!item.esgotado_ate && new Date(item.esgotado_ate).getTime() > Date.now()
  const dias = rotuloProgramacao(item.programacao)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-papel-2/50">
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={cn('min-w-0 truncate font-medium', apagado ? 'text-tinta-2' : 'text-tinta')}>{item.nome}</span>
          {!item.ativo && <Badge tom="neutro" className="shrink-0">Desligado</Badge>}
          {esgotado && <Badge tom="atencao" className="shrink-0">Esgotado</Badge>}
          {item.sugerivel && <Badge tom="marca" className="shrink-0">Sugerido</Badge>}
          {item.so_encomenda && <Badge tom="atencao" className="shrink-0">Só encomenda</Badge>}
          {dias && <Badge tom="atencao" className="shrink-0">{dias}</Badge>}
        </div>
        {item.descricao && <p className="mt-0.5 truncate text-xs text-tinta-2">{item.descricao}</p>}
        {totaisPorTamanho(item).length > 0 && (
          <p className="mt-0.5 truncate text-xs text-tinta-2">Total por tamanho: {totaisPorTamanho(item).join(' · ')}</p>
        )}
        {item.grupos.length > 0 && (
          <p className="mt-0.5 truncate text-xs text-tinta-2">
            Escolhas: {item.grupos.map((g) => g.nome).join(', ')}
          </p>
        )}
      </div>
      <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <span className="flex-none tabular-nums text-sm font-semibold text-tinta">{rotuloPrecoItem(item)}</span>
        {esgotadoPorHorario && (
          <Button variante="ghost" onClick={() => aoAlternar(item, true)} disabled={ocupado} className="flex-none px-2.5 text-sm">
            Voltar a vender
          </Button>
        )}
        <span data-guia="cardapio.disponivel" className="inline-flex flex-none rounded-pill">
          <Switch
            ligado={item.ativo}
            carregando={ocupado}
            onMudar={(ligado) => aoAlternar(item, ligado)}
            rotulo={`${item.ativo ? 'Desligar' : 'Ligar'} ${item.nome}`}
          />
        </span>
        {aoCopiar && (
          <Button variante="ghost" data-guia="cardapio.copiar" aria-label={`Copiar ${item.nome} para outra loja`} onClick={() => aoCopiar(item)} className="flex-none px-2.5">
            <Copy strokeWidth={1.75} className="size-4" aria-hidden />
          </Button>
        )}
        {aoEditar && (
          <Button variante="ghost" data-guia="cardapio.item-editar" aria-label={`Editar ${item.nome}`} onClick={() => aoEditar(item)} className="flex-none px-2.5">
            <Pencil strokeWidth={1.75} className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  )
}
